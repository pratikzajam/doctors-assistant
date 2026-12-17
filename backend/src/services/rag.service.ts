import { AppDataSource } from '../config/data-source';
import { Consultation } from '../entities/consultation.entity';
import { MedicalDocument } from '../entities/medical-document.entity';
import { MedicalObservation } from '../entities/medical-observation.entity';
import { Patient } from '../entities/patient.entity';
import { UserRole } from '../entities/enums';
import {
  getPatientObservationTrends,
  ObservationTrendSeries,
} from '../modules/observations/observations.service';
import { verifyPatientAccess } from '../utils/ownership';
import { searchPatientDocumentChunks, VectorSearchMatch } from './vector.service';

export interface RagContextBundle {
  patient: Patient;
  consultations: Consultation[];
  observations: MedicalObservation[];
  observationTrends: ObservationTrendSeries[];
  documents: MedicalDocument[];
  matchedChunks: VectorSearchMatch[];
  formattedContext: string;
}

export async function retrievePatientClinicalContext(params: {
  patientId: string;
  userId: string;
  userRole: UserRole;
  query: string;
  topKChunks?: number;
}): Promise<RagContextBundle> {
  const patient = await verifyPatientAccess(params.patientId, params.userId, params.userRole);

  const consultationRepo = AppDataSource.getRepository(Consultation);
  const observationRepo = AppDataSource.getRepository(MedicalObservation);
  const documentRepo = AppDataSource.getRepository(MedicalDocument);

  const [consultations, observations, observationTrends, documents] = await Promise.all([
    consultationRepo.find({
      where: { patientId: patient.id },
      relations: { clinicalFindings: true },
      order: { consultationDate: 'DESC', createdAt: 'DESC' },
      take: 30,
    }),
    observationRepo.find({
      where: { patientId: patient.id },
      relations: { document: true },
      order: { testDate: 'DESC', createdAt: 'DESC' },
      take: 100,
    }),
    getPatientObservationTrends(patient.id, params.userId, params.userRole),
    documentRepo.find({
      where: { patientId: patient.id },
      order: { createdAt: 'DESC' },
      take: 30,
    }),
  ]);

  let matchedChunks: VectorSearchMatch[] = [];
  if (documents.length > 0) {
    try {
      matchedChunks = await searchPatientDocumentChunks({
        patientId: patient.id,
        userId: params.userId,
        userRole: params.userRole,
        query: params.query,
        topK: params.topKChunks ?? 8,
      });
    } catch (err) {
      // If Gemini embedding API is unavailable or document has no embeddings yet,
      // continue with deterministic SQL clinical records and report gracefully.
      console.warn('Vector search skipped/failed during RAG retrieval:', err);
    }
  }

  const lines: string[] = [];

  lines.push('=== PATIENT PROFILE (STRUCTURED SQL RECORD) ===');
  lines.push(
    `Patient: ${patient.fullName} (ID: ${patient.patientCode}), DOB: ${patient.dateOfBirth}, Gender: ${patient.gender}, Blood Group: ${patient.bloodGroup ?? 'Not recorded'}`,
  );
  lines.push(
    `Known Allergies: ${patient.knownAllergies.length > 0 ? patient.knownAllergies.join(', ') : 'None recorded'}`,
  );
  lines.push(
    `Existing Conditions: ${patient.existingConditions.length > 0 ? patient.existingConditions.join(', ') : 'None recorded'}`,
  );

  lines.push('\n=== CHRONOLOGICAL CONSULTATION HISTORY (LATEST FIRST) ===');
  if (consultations.length === 0) {
    lines.push('No consultations recorded.');
  } else {
    for (const c of consultations) {
      const dateStr = c.consultationDate.toISOString().slice(0, 10);
      lines.push(`- Consultation [${dateStr}] (ID: ${c.id}):`);
      lines.push(`  Chief Complaint: ${c.chiefComplaint}`);
      if (c.symptoms.length > 0) lines.push(`  Symptoms: ${c.symptoms.join(', ')}`);
      if (c.diagnoses.length > 0) lines.push(`  Doctor Diagnoses: ${c.diagnoses.join(', ')}`);
      if (c.doctorsNotes) lines.push(`  Doctor Notes: ${c.doctorsNotes}`);
      if (c.prescribedMedications?.length > 0) {
        const meds = c.prescribedMedications
          .map((m) => [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' '))
          .join('; ');
        lines.push(`  Medications: ${meds}`);
      }
      if (c.clinicalFindings?.length > 0) {
        const findings = c.clinicalFindings
          .map((f) => `${f.title} (${f.category}${f.severity ? `, ${f.severity}` : ''}): ${f.description}`)
          .join(' | ');
        lines.push(`  Clinical Findings: ${findings}`);
      }
      if (c.followUpDate) {
        lines.push(`  Follow-up Date: ${c.followUpDate.toISOString().slice(0, 10)}`);
      }
    }
  }

  lines.push('\n=== STRUCTURED MEDICAL OBSERVATIONS & EXACT VALUES (SQL) ===');
  if (observations.length === 0) {
    lines.push('No structured lab/vital observations recorded.');
  } else {
    for (const o of observations) {
      const dateStr = o.testDate.toISOString().slice(0, 10);
      const val = o.numericValue !== null ? o.numericValue : (o.valueText ?? 'N/A');
      const ref =
        o.referenceRangeText ||
        (o.referenceRangeMin !== null || o.referenceRangeMax !== null
          ? `${o.referenceRangeMin ?? ''} - ${o.referenceRangeMax ?? ''}`
          : 'Not specified');
      const src = o.document ? `Document "${o.document.title}"` : 'Manual Clinical Entry';
      lines.push(
        `- [${dateStr}] ${o.testName} (key: ${o.normalizedKey}): ${val} ${o.unit ?? ''} | Ref: ${ref} | Abnormal: ${o.isAbnormal === null ? 'Unknown' : o.isAbnormal ? 'YES' : 'NO'} | Verification: ${o.verificationStatus}${o.uncertaintyReason ? ` (Uncertain: ${o.uncertaintyReason})` : ''} | Source: ${src}`,
      );
    }
  }

  if (observationTrends.length > 0) {
    lines.push('\n=== COMPUTED OBSERVATION TRENDS (SQL) ===');
    for (const t of observationTrends) {
      const pts = t.points
        .map((p) => `${p.testDate.slice(0, 10)}: ${p.numericValue ?? p.valueText ?? 'N/A'} ${p.unit ?? ''}`)
        .join(' -> ');
      lines.push(
        `- ${t.displayName} (${t.normalizedKey}): ${pts}${t.delta !== null ? ` [Latest change: ${t.delta > 0 ? `+${t.delta}` : t.delta}]` : ''}`,
      );
    }
  }

  lines.push('\n=== UPLOADED DOCUMENTS INVENTORY ===');
  if (documents.length === 0) {
    lines.push('No uploaded medical documents.');
  } else {
    for (const d of documents) {
      const flags = d.uncertaintyFlags?.length ?? 0;
      lines.push(
        `- Document "${d.title}" (${d.documentType}, File: ${d.originalFileName}, Report Date: ${d.reportDate ?? 'Unknown'}, Status: ${d.processingStatus}, Uncertainty Flags: ${flags})`,
      );
    }
  }

  lines.push('\n=== SEMANTICALLY MATCHED DOCUMENT EXCERPTS (PGVECTOR) ===');
  if (matchedChunks.length === 0) {
    lines.push('No matching vector excerpts retrieved.');
  } else {
    for (const chunk of matchedChunks) {
      lines.push(
        `[Source: "${chunk.documentTitle}" (${chunk.originalFileName}) | Report Date: ${chunk.reportDate ?? 'Unknown'} | Similarity: ${chunk.similarity.toFixed(3)}]\n${chunk.content}`,
      );
    }
  }

  return {
    patient,
    consultations,
    observations,
    observationTrends,
    documents,
    matchedChunks,
    formattedContext: lines.join('\n'),
  };
}
