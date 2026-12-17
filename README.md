# Doctor's Assistant — AI-Powered Patient Medical Records & Clinical Support System

A full-stack clinical support portfolio application that helps doctors manage fictional patient medical records, chronological consultation histories, multimodal medical documents (PDFs, prescriptions, lab images), structured laboratory observations, and a patient-scoped AI clinical support assistant backed by **PostgreSQL + pgvector** and **Google Gemini**.

> **Clinical & Portfolio Disclaimer:** This application is built for portfolio demonstration using **fictional patients and synthetic medical reports**. The AI acts strictly as a clinical support assistant—it never confirms diagnoses, prescribes medication, or recommends dosage changes. All clinical decisions remain with the treating physician.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide Icons
- **Backend:** Node.js, Express, TypeScript, TypeORM, Zod, Multer
- **Database:** Supabase PostgreSQL + `pgvector` (`vector(768)` + HNSW cosine index)
- **File Storage:** Supabase Storage (private bucket + short-lived signed URLs)
- **AI Integration (Server-side only):** Google Gemini API (`@google/genai`)
  - Multimodal extraction & clinical chat: `gemini-3.6-flash` (configurable)
  - Document & query embeddings: `gemini-embedding-2` (configurable, 768 dimensions)

> See [APPLICATION_FLOW.md](./APPLICATION_FLOW.md) for detailed end-to-end data, document extraction, RAG, and security flows.

---

## Project Structure

```text
Ai_assistant/
├── .env.example
├── README.md
├── backend/
│   ├── src/
│   │   ├── app.ts
│   │   ├── server.ts
│   │   ├── config/              # env.ts, data-source.ts
│   │   ├── entities/            # 9 TypeORM entities (User, Patient, Consultation, etc.)
│   │   ├── migrations/          # SQL migration enabling pgvector & creating schema
│   │   ├── middleware/          # JWT auth, RBAC, Zod validation, Multer upload, errors
│   │   ├── modules/             # auth, patients, consultations, documents, observations, ai, dashboard
│   │   ├── services/            # supabase, gemini, chunking, vector, rag
│   │   ├── scripts/             # run-migrations.ts, revert-migration.ts, seed.ts
│   │   └── utils/               # errors, normalize, ownership
│   └── tests/                   # Automated unit & route tests
└── frontend/
    └── src/
        ├── api/                 # Axios client & typed API modules
        ├── context/             # AuthContext
        ├── components/          # layout, common, patients, consultations, documents, observations, ai
        └── pages/               # Dashboard, Patients, PatientProfile, Consultations, Documents, AiAssistant, Settings
```

---

## Prerequisites

1. **Node.js** 20+ (tested on v24)
2. **Supabase Project** (PostgreSQL with `pgvector` support + Storage)
3. **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

---

## Setup Instructions

### 1. Install Dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `backend/.env`:

```bash
cp .env.example backend/.env
```

Fill in the required credentials in `backend/.env`:

- `DATABASE_URL`: Your Supabase PostgreSQL connection string (Settings -> Database -> Connection String). Set `DB_SSL=true`.
- `JWT_SECRET`: A strong random string (at least 16–32+ characters).
- `SUPABASE_URL` & `SUPABASE_SECRET_KEY` (from Supabase Project Settings -> API Keys).
- `SUPABASE_STORAGE_BUCKET`: Private bucket name (default: `medical-documents`).
- `GEMINI_API_KEY`: Your Google Gemini API key (kept strictly server-side).
- `GEMINI_CHAT_MODEL`: Default `gemini-3.6-flash`
- `GEMINI_EMBEDDING_MODEL`: Default `gemini-embedding-2`

*(Optional)* If running the frontend against a non-proxied API URL, create `frontend/.env` with `VITE_API_BASE_URL=http://localhost:5000/api`. During local `vite dev`, `/api` is automatically proxied to `http://localhost:5000`.

### 3. Run Database Migrations (`pgvector` + Schema)

```bash
cd backend
npm run migration:run
```

This enables `uuid-ossp` and `vector`, creates all 9 relational tables, indexes, and the `HNSW` cosine index on `document_chunks.embedding`.

### 4. Seed Synthetic Portfolio Data (Optional)

```bash
cd backend
npm run seed
```

Seeds a fictional doctor account and synthetic patients/consultations/observations/documents:
- **Email:** `dr.elena.vance@clinic.demo`
- **Password:** `DemoDoctor@2026`

*(If `GEMINI_API_KEY` is configured when running `npm run seed`, document chunks are also embedded into `pgvector` automatically.)*

### 5. Run Locally

In two terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend App (http://localhost:5173)
cd frontend
npm run dev
```

---

## Testing & Verification

```bash
# Backend typecheck, build, and automated tests
cd backend
npm run typecheck
npm run build
npm test

# Frontend typecheck, unit tests, and production build
cd frontend
npm run typecheck
npm test
npm run build
```

---

## Key Security & Clinical Guardrails

- **Doctor-Patient Ownership Isolation:** Every patient, consultation, document, observation, `pgvector` similarity search, and AI chat thread checks `patient.doctorId === req.user.id` (unless `ADMIN`), including inside the raw `pgvector` SQL `WHERE` clause.
- **No Guessing on Unclear Documents:** Gemini extraction preserves raw text, flags unreadable handwriting or uncertain medicine names/dosages in `uncertaintyFlags`, and keeps original files accessible via short-lived Supabase signed URLs.
- **Exact SQL for Numeric Lab Data:** Lab values, reference ranges, abnormal flags, and historical trends are queried deterministically via SQL (`medical_observations`)—never guessed from vector search.
- **Clear Fact vs. AI Separation:** AI responses separate **Recorded Facts (with citations)** from **AI-Generated Observations**, list **Uncertainties**, and defer all clinical decisions to the physician.
