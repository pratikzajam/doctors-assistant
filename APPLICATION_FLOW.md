# Doctor's Assistant — End-to-End Application Flow

This document explains how data, requests, AI processing, and access control flow through **Doctor's Assistant** across the React frontend, Express + TypeORM backend, Supabase PostgreSQL (`pgvector`), Supabase Storage, and Google Gemini API.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
  Doctor["Physician (React + Vite + Tailwind UI)"] -->|REST JSON + JWT / Multipart| API["Express + TypeScript API"]
  API -->|JWT Auth & Ownership Guard| AuthZ["authenticate + verifyPatientAccess"]
  AuthZ -->|TypeORM Queries| PG["Supabase PostgreSQL (9 Tables + RLS)"]
  AuthZ -->|Parameterized Vector SQL| PGV["pgvector (document_chunks.embedding, HNSW)"]
  API -->|Private Upload / Signed URLs| Storage["Supabase Storage (medical-documents bucket)"]
  API -->|Multimodal Extraction & Chat| GeminiChat["Google Gemini Chat Model"]
  API -->|Chunk & Query Embeddings| GeminiEmb["Google Gemini Embedding Model (768-dim)"]
```

---

## 2. Authentication & Access Control Flow

1. **Registration / Login (`POST /api/auth/register`, `POST /api/auth/login`)**
   - Credentials are validated with Zod (`auth.schema.ts`).
   - Passwords are hashed using `bcryptjs` (`12` rounds) and stored in `users`.
   - On success, the server returns a signed JWT (`sub`, `email`, `role`) which the frontend stores in `localStorage` and attaches via Axios interceptors (`frontend/src/api/client.ts`).
2. **Route Protection & Patient Ownership Isolation**
   - Protected UI routes are wrapped in `ProtectedRoute` (`frontend/src/components/common/ProtectedRoute.tsx`).
   - Every protected API route runs `authenticate` (`backend/src/middleware/auth.middleware.ts`), verifying the JWT and loading the user from PostgreSQL.
   - Every patient-scoped operation calls `verifyPatientAccess(patientId, userId, userRole)` (`backend/src/utils/ownership.ts`) to ensure `patient.doctorId === req.user.id` (unless `ADMIN`), returning `403 Forbidden` on cross-doctor access attempts.

---

## 3. Patient Management & Consultation History Flow

1. **Register & Search Patients (`/patients`)**
   - `POST /api/patients` creates a patient row scoped to `doctorId` and generates a unique `patientCode` (e.g., `PAT-1001`) if not provided.
   - `GET /api/patients?q=` searches by `full_name` or `patient_code` (`ILIKE`), restricted to the authenticated doctor's patients.
2. **Consultations & Clinical Findings (`/patients/:id` & `/consultations`)**
   - `POST /api/consultations` creates a consultation (chief complaint, symptoms, doctor's notes, diagnoses, prescribed medications JSONB, follow-up date) and any inline `clinicalFindings` inside a TypeORM transaction.
   - `POST/PATCH/DELETE /api/consultations/:id/findings` manages individual exam/vital findings linked to both `consultationId` and `patientId`.
   - `GET /api/patients/:id/history` aggregates the patient profile, consultations (`consultationDate DESC`), documents (`createdAt DESC`), observations (`testDate DESC`), and a unified latest-first `timeline`.

---

## 4. Medical Document Upload, Gemini Extraction & Review Flow

```mermaid
sequenceDiagram
  actor Doctor
  participant UI as React Frontend
  participant API as Express Backend
  participant Storage as Supabase Storage
  participant Gemini as Google Gemini API
  participant DB as PostgreSQL + pgvector

  Doctor->>UI: Select patient & upload PDF/JPG/PNG
  UI->>API: POST /api/documents/upload (multipart/form-data)
  API->>API: Validate MIME, 4.5 MB limit & magic bytes
  API->>Storage: Upload original file (patients/patientId/timestamp-name)
  API->>DB: Insert medical_documents (status = PENDING)
  API->>Gemini: Multimodal extract (inlineData + safety prompt)
  Gemini-->>API: rawText, reportDate, observations, medications, uncertaintyFlags
  API->>DB: Save extraction (status = NEEDS_REVIEW)
  API->>DB: Sync medical_observations (SQL)
  API->>Gemini: Embed document chunks (768-dim)
  API->>DB: Store chunks & vectors in document_chunks
  API-->>UI: Return processed document
  Doctor->>UI: Open Review Drawer (Original file + Extracted text)
  Doctor->>API: PATCH /api/documents/:id/review (Verify / Correct)
  API->>DB: Update document (VERIFIED) & refresh pgvector chunks
```

### Key Document Rules
- **Original File Preservation:** Original files are stored in the private `medical-documents` bucket and accessed via short-lived 15-minute signed URLs (`GET /api/documents/:id/file-url`).
- **No Silent Guessing:** `extractMedicalDocumentWithGemini` (`backend/src/services/gemini.service.ts`) marks illegible handwriting as `[ILLEGIBLE]` / `[UNCERTAIN]` and logs entries in `uncertaintyFlags`.
- **X-Ray / Imaging (`IMAGING`) Handling:** Written radiology reports are transcribed verbatim; raw X-ray images without report text capture visible markers (`L`/`R`, `PA`/`AP`, dates) and always flag `"Radiology Interpretation"` in `uncertaintyFlags` for physician/radiologist review.
- **Re-processing & Review:** Doctors can re-run extraction (`POST /api/documents/:id/process`) or edit and verify extracted content (`PATCH /api/documents/:id/review`), which automatically updates `document_chunks` embeddings.

---

## 5. Structured Medical Observations & SQL Trends Flow

1. **Extraction Sync (`syncObservationsFromDocument`)**
   - Every lab/vital measurement extracted by Gemini is normalized using `normalizeObservationKey` (`backend/src/utils/normalize.ts`, e.g., `HbA1c` → `hba1c`, `Fasting Blood Glucose` → `fasting_blood_glucose`, `LDL Cholesterol` → `ldl_cholesterol`).
   - Numeric values are checked deterministically against `referenceRangeMin` and `referenceRangeMax` via `computeIsAbnormal`.
   - Uncertain readings are marked `FLAGGED`; confident ones start `UNVERIFIED` until reviewed by the doctor (`VERIFIED` or `CORRECTED`).
2. **Exact SQL Querying & Trends**
   - Numeric lab data is **never** retrieved via vector search.
   - `GET /api/observations` and `GET /api/observations/patient/:patientId/trends` run deterministic PostgreSQL queries to return exact values, units, reference ranges, abnormal flags, and chronological deltas.

---

## 6. Hybrid RAG & Patient-Scoped AI Clinical Assistant Flow

```mermaid
flowchart LR
  Q["Doctor Question + conversationId"] --> Auth["Verify JWT + Conversation & Patient Ownership"]
  Auth --> SaveUser["Persist USER message in chat_messages"]
  SaveUser --> SQL["PostgreSQL Retrieval: Profile, Consultations, Findings, Observations & Trends"]
  SaveUser --> Vec["pgvector Retrieval: Embed Query -> Cosine Search WHERE patient_id = X"]
  SQL --> Prompt["Assemble Grounded Clinical Context + History"]
  Vec --> Prompt
  Prompt --> LLM["Gemini Chat Model (Clinical Support System Prompt)"]
  LLM --> Parse["parseClinicalChatResponse (Normalize Facts, AI Observations, Uncertainties)"]
  Parse --> SaveAI["Persist ASSISTANT message + structuredPayload"]
  SaveAI --> Render["ClinicalMessageCard (Recorded Facts vs AI Observations + Citations)"]
```

### Clinical Support Guardrails
- **Strict Patient Isolation:** `searchPatientDocumentChunks` (`backend/src/services/vector.service.ts`) verifies patient ownership in TypeScript **and** filters by `dc.patient_id = $2::uuid` and `p.doctor_id` inside the PostgreSQL `pgvector` query.
- **Fact vs. AI Separation:** `ClinicalMessageCard` (`frontend/src/components/ai/ClinicalMessageCard.tsx`) displays **Recorded Facts (From Patient Records)** with source citations separately from **AI-Generated Observations (Not a Diagnosis)**, **Areas You May Wish to Investigate**, **Uncertainties & Missing Information**, and the physician-authority disclaimer.
- **Multi-turn Continuity:** Recent messages in the active `ChatConversation` are passed along with freshly retrieved SQL + `pgvector` evidence on each follow-up question.

---

## 7. Dashboard Overview Flow

- On login or visiting `/dashboard`, the frontend calls `GET /api/dashboard/summary` (`backend/src/modules/dashboard/dashboard.service.ts`).
- The backend runs doctor-scoped aggregate SQL queries returning:
  - Total patients, total consultations, total documents, documents awaiting review, abnormal observations count, and upcoming follow-ups count.
  - Latest 5 consultations, latest 5 uploaded documents (with uncertainty counts), and next 6 upcoming follow-ups.
