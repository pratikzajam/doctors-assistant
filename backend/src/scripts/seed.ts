import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/data-source';
import { env } from '../config/env';
import { User } from '../entities/user.entity';
import { Patient } from '../entities/patient.entity';
import { Consultation } from '../entities/consultation.entity';
import { ClinicalFinding } from '../entities/clinical-finding.entity';
import { MedicalDocument } from '../entities/medical-document.entity';
import { MedicalObservation } from '../entities/medical-observation.entity';
import {
  DocumentProcessingStatus,
  DocumentType,
  FindingCategory,
  FindingSeverity,
  ObservationVerificationStatus,
  UserRole,
} from '../entities/enums';
import { indexDocumentChunks } from '../services/vector.service';

async function seed() {
  if (!env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Configure backend/.env before running the seed script.');
    process.exit(1);
  }

  await AppDataSource.initialize();

  try {
    const userRepo = AppDataSource.getRepository(User);
    const patientRepo = AppDataSource.getRepository(Patient);
    const consultationRepo = AppDataSource.getRepository(Consultation);
    const findingRepo = AppDataSource.getRepository(ClinicalFinding);
    const documentRepo = AppDataSource.getRepository(MedicalDocument);
    const observationRepo = AppDataSource.getRepository(MedicalObservation);

    const demoEmail = 'dr.elena.vance@clinic.demo';
    let doctor = await userRepo.findOne({ where: { email: demoEmail } });

    if (!doctor) {
      const passwordHash = await bcrypt.hash('DemoDoctor@2026', 12);
      doctor = await userRepo.save(
        userRepo.create({
          email: demoEmail,
          passwordHash,
          fullName: 'Dr. Elena Vance',
          role: UserRole.DOCTOR,
          specialization: 'Internal Medicine',
          licenseNumber: 'MED-DEMO-402',
        }),
      );
      console.log('Created demo doctor:', demoEmail);
    } else {
      console.log('Demo doctor already exists:', demoEmail);
    }

    const existingPat = await patientRepo.findOne({ where: { patientCode: 'PAT-1001' } });
    if (existingPat) {
      console.log('Synthetic patients already seeded (PAT-1001 exists). Skipping duplicate seed.');
      return;
    }

    const daysFromNow = (days: number) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return d;
    };

    // 1. Fictional Patient 1: Aarav Sharma (Diabetes & Hypertension follow-up)
    const pat1 = await patientRepo.save(
      patientRepo.create({
        patientCode: 'PAT-1001',
        doctorId: doctor.id,
        fullName: 'Aarav Sharma',
        dateOfBirth: '1978-04-12',
        gender: 'Male',
        phone: '+1-555-0101',
        email: 'aarav.sharma@synthetic.demo',
        address: '101 Maple Crest Lane (Fictional)',
        bloodGroup: 'O+',
        knownAllergies: ['Penicillin', 'Sulfonamides'],
        existingConditions: ['Type 2 Diabetes Mellitus', 'Essential Hypertension'],
      }),
    );

    const p1c1 = await consultationRepo.save(
      consultationRepo.create({
        patientId: pat1.id,
        doctorId: doctor.id,
        consultationDate: daysFromNow(-120),
        chiefComplaint: 'Routine glycemic review and mild morning headaches',
        symptoms: ['Morning headache', 'Mild fatigue', 'Increased thirst'],
        doctorsNotes:
          'Patient reports inconsistent home glucose monitoring over the past 2 months. Counseled on low-glycemic diet and daily blood pressure log.',
        diagnoses: ['Type 2 Diabetes Mellitus (suboptimal control)', 'Essential Hypertension'],
        prescribedMedications: [
          { name: 'Metformin', dosage: '500 mg', frequency: 'Twice daily', duration: '90 days' },
          { name: 'Lisinopril', dosage: '10 mg', frequency: 'Once daily', duration: '90 days' },
        ],
        followUpDate: daysFromNow(-45),
      }),
    );

    const p1c2 = await consultationRepo.save(
      consultationRepo.create({
        patientId: pat1.id,
        doctorId: doctor.id,
        consultationDate: daysFromNow(-14),
        chiefComplaint: 'Follow-up after Q4 blood panel; improved energy, occasional tension headache',
        symptoms: ['Occasional tension headache'],
        doctorsNotes:
          'HbA1c improved from 7.8% to 6.7% with dietary adherence and Metformin. Blood pressure remains mildly elevated in clinic; continue home BP log.',
        diagnoses: ['Type 2 Diabetes Mellitus (improving)', 'Essential Hypertension'],
        prescribedMedications: [
          { name: 'Metformin', dosage: '500 mg', frequency: 'Twice daily', duration: '90 days' },
          { name: 'Lisinopril', dosage: '10 mg', frequency: 'Once daily', duration: '90 days' },
        ],
        followUpDate: daysFromNow(14),
      }),
    );

    await findingRepo.save([
      findingRepo.create({
        consultationId: p1c1.id,
        patientId: pat1.id,
        category: FindingCategory.VITAL_SIGN,
        title: 'Clinic Blood Pressure',
        description: '146/92 mmHg seated after 5 minutes rest',
        severity: FindingSeverity.MODERATE,
        recordedAt: p1c1.consultationDate,
      }),
      findingRepo.create({
        consultationId: p1c2.id,
        patientId: pat1.id,
        category: FindingCategory.VITAL_SIGN,
        title: 'Clinic Blood Pressure',
        description: '134/84 mmHg seated; improved from prior visit',
        severity: FindingSeverity.MILD,
        recordedAt: p1c2.consultationDate,
      }),
    ]);

    const p1Doc1 = await documentRepo.save(
      documentRepo.create({
        patientId: pat1.id,
        consultationId: p1c1.id,
        uploadedById: doctor.id,
        title: 'Synthetic Metabolic & HbA1c Panel (Baseline)',
        documentType: DocumentType.BLOOD_TEST,
        originalFileName: 'aarav_sharma_baseline_panel.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 142800,
        storagePath: `synthetic/seed/${pat1.id}/baseline_panel.pdf`,
        processingStatus: DocumentProcessingStatus.VERIFIED,
        reportDate: daysFromNow(-120).toISOString().slice(0, 10),
        rawExtractedText:
          'SYNTHETIC LAB REPORT - Aarav Sharma (PAT-1001)\nHbA1c: 7.8 % (Ref: 4.0 - 5.6 %)\nFasting Blood Glucose: 158 mg/dL (Ref: 70 - 99 mg/dL)\nSerum Creatinine: 0.98 mg/dL (Ref: 0.70 - 1.30 mg/dL)\nTotal Cholesterol: 214 mg/dL (Ref: < 200 mg/dL)',
        structuredExtraction: {
          documentSummary:
            'Baseline metabolic panel showing elevated HbA1c (7.8%), fasting glucose (158 mg/dL), and borderline total cholesterol (214 mg/dL); renal creatinine within range.',
          diagnosesOrImpressions: ['Elevated HbA1c and fasting glucose'],
        },
        uncertaintyFlags: [],
        reviewedAt: new Date(),
        reviewedById: doctor.id,
      }),
    );

    const p1Doc2 = await documentRepo.save(
      documentRepo.create({
        patientId: pat1.id,
        consultationId: p1c2.id,
        uploadedById: doctor.id,
        title: 'Synthetic Follow-Up Blood Report & Handwritten Rx Note',
        documentType: DocumentType.BLOOD_TEST,
        originalFileName: 'aarav_sharma_followup_labs.png',
        mimeType: 'image/png',
        fileSizeBytes: 218400,
        storagePath: `synthetic/seed/${pat1.id}/followup_labs.png`,
        processingStatus: DocumentProcessingStatus.NEEDS_REVIEW,
        reportDate: daysFromNow(-16).toISOString().slice(0, 10),
        rawExtractedText:
          'SYNTHETIC FOLLOW-UP LABS - Aarav Sharma (PAT-1001)\nHbA1c: 6.7 % (Ref: 4.0 - 5.6 %)\nFasting Blood Glucose: 118 mg/dL (Ref: 70 - 99 mg/dL)\nSerum Creatinine: 1.02 mg/dL (Ref: 0.70 - 1.30 mg/dL)\nTotal Cholesterol: 188 mg/dL (Ref: < 200 mg/dL)\nHandwritten margin note: Continue [ILLEGIBLE] vitamin supplement?',
        structuredExtraction: {
          documentSummary:
            'Follow-up blood panel showing improved HbA1c (6.7%) and fasting glucose (118 mg/dL), normalized total cholesterol (188 mg/dL), and one smudged handwritten margin note.',
          medications: [
            {
              name: 'Vitamin [ILLEGIBLE]',
              dosage: null,
              uncertain: true,
              uncertaintyReason: 'Handwritten margin note smudged',
            },
          ],
        },
        uncertaintyFlags: [
          {
            field: 'Handwritten margin note',
            reason: 'Cursive handwriting at bottom margin is partially smudged',
            originalSnippet: 'Continue [ILLEGIBLE] vitamin supplement?',
          },
        ],
      }),
    );

    await observationRepo.save([
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c1.id,
        documentId: p1Doc1.id,
        testName: 'HbA1c',
        normalizedKey: 'hba1c',
        numericValue: 7.8,
        valueText: '7.8',
        unit: '%',
        referenceRangeMin: 4.0,
        referenceRangeMax: 5.6,
        referenceRangeText: '4.0 - 5.6 %',
        isAbnormal: true,
        testDate: daysFromNow(-120),
        extractionConfidence: 0.98,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c2.id,
        documentId: p1Doc2.id,
        testName: 'HbA1c',
        normalizedKey: 'hba1c',
        numericValue: 6.7,
        valueText: '6.7',
        unit: '%',
        referenceRangeMin: 4.0,
        referenceRangeMax: 5.6,
        referenceRangeText: '4.0 - 5.6 %',
        isAbnormal: true,
        testDate: daysFromNow(-16),
        extractionConfidence: 0.97,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c1.id,
        documentId: p1Doc1.id,
        testName: 'Fasting Blood Glucose',
        normalizedKey: 'fasting_blood_glucose',
        numericValue: 158,
        valueText: '158',
        unit: 'mg/dL',
        referenceRangeMin: 70,
        referenceRangeMax: 99,
        referenceRangeText: '70 - 99 mg/dL',
        isAbnormal: true,
        testDate: daysFromNow(-120),
        extractionConfidence: 0.97,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c2.id,
        documentId: p1Doc2.id,
        testName: 'Fasting Blood Glucose',
        normalizedKey: 'fasting_blood_glucose',
        numericValue: 118,
        valueText: '118',
        unit: 'mg/dL',
        referenceRangeMin: 70,
        referenceRangeMax: 99,
        referenceRangeText: '70 - 99 mg/dL',
        isAbnormal: true,
        testDate: daysFromNow(-16),
        extractionConfidence: 0.96,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c1.id,
        documentId: p1Doc1.id,
        testName: 'Total Cholesterol',
        normalizedKey: 'cholesterol_total',
        numericValue: 214,
        valueText: '214',
        unit: 'mg/dL',
        referenceRangeMin: 0,
        referenceRangeMax: 199.9,
        referenceRangeText: '< 200 mg/dL',
        isAbnormal: true,
        testDate: daysFromNow(-120),
        extractionConfidence: 0.95,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c2.id,
        documentId: p1Doc2.id,
        testName: 'Total Cholesterol',
        normalizedKey: 'cholesterol_total',
        numericValue: 188,
        valueText: '188',
        unit: 'mg/dL',
        referenceRangeMin: 0,
        referenceRangeMax: 199.9,
        referenceRangeText: '< 200 mg/dL',
        isAbnormal: false,
        testDate: daysFromNow(-16),
        extractionConfidence: 0.96,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat1.id,
        consultationId: p1c2.id,
        documentId: p1Doc2.id,
        testName: 'Serum Creatinine',
        normalizedKey: 'creatinine',
        numericValue: 1.02,
        valueText: '1.02',
        unit: 'mg/dL',
        referenceRangeMin: 0.7,
        referenceRangeMax: 1.3,
        referenceRangeText: '0.70 - 1.30 mg/dL',
        isAbnormal: false,
        testDate: daysFromNow(-16),
        extractionConfidence: 0.95,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
    ]);

    // 2. Fictional Patient 2: Maya Lin (Anemia & Thyroid follow-up)
    const pat2 = await patientRepo.save(
      patientRepo.create({
        patientCode: 'PAT-1002',
        doctorId: doctor.id,
        fullName: 'Maya Lin',
        dateOfBirth: '1991-09-23',
        gender: 'Female',
        phone: '+1-555-0148',
        email: 'maya.lin@synthetic.demo',
        address: '45 Cedar Grove Rd (Fictional)',
        bloodGroup: 'A+',
        knownAllergies: ['Latex'],
        existingConditions: ['Iron Deficiency Anemia', 'Subclinical Hypothyroidism'],
      }),
    );

    const p2c1 = await consultationRepo.save(
      consultationRepo.create({
        patientId: pat2.id,
        doctorId: doctor.id,
        consultationDate: daysFromNow(-30),
        chiefComplaint: 'Fatigue, exertional dizziness, and cold intolerance',
        symptoms: ['Fatigue', 'Dizziness', 'Cold intolerance'],
        doctorsNotes:
          'Pale conjunctivae noted. Ordered CBC and thyroid panel; started oral iron supplementation.',
        diagnoses: ['Iron Deficiency Anemia'],
        prescribedMedications: [
          { name: 'Ferrous Sulfate', dosage: '325 mg', frequency: 'Once daily', duration: '60 days' },
        ],
        followUpDate: daysFromNow(7),
      }),
    );

    const p2Doc1 = await documentRepo.save(
      documentRepo.create({
        patientId: pat2.id,
        consultationId: p2c1.id,
        uploadedById: doctor.id,
        title: 'Synthetic CBC & Thyroid Panel',
        documentType: DocumentType.BLOOD_TEST,
        originalFileName: 'maya_lin_cbc_thyroid.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 118200,
        storagePath: `synthetic/seed/${pat2.id}/cbc_thyroid.pdf`,
        processingStatus: DocumentProcessingStatus.VERIFIED,
        reportDate: daysFromNow(-28).toISOString().slice(0, 10),
        rawExtractedText:
          'SYNTHETIC LAB REPORT - Maya Lin (PAT-1002)\nHaemoglobin: 10.4 g/dL (Ref: 12.0 - 15.5 g/dL)\nTSH: 5.8 mIU/L (Ref: 0.4 - 4.0 mIU/L)',
        structuredExtraction: {
          documentSummary: 'Low haemoglobin (10.4 g/dL) and mildly elevated TSH (5.8 mIU/L).',
        },
        uncertaintyFlags: [],
        reviewedAt: new Date(),
        reviewedById: doctor.id,
      }),
    );

    await observationRepo.save([
      observationRepo.create({
        patientId: pat2.id,
        consultationId: p2c1.id,
        documentId: p2Doc1.id,
        testName: 'Haemoglobin',
        normalizedKey: 'haemoglobin',
        numericValue: 10.4,
        valueText: '10.4',
        unit: 'g/dL',
        referenceRangeMin: 12.0,
        referenceRangeMax: 15.5,
        referenceRangeText: '12.0 - 15.5 g/dL',
        isAbnormal: true,
        testDate: daysFromNow(-28),
        extractionConfidence: 0.99,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
      observationRepo.create({
        patientId: pat2.id,
        consultationId: p2c1.id,
        documentId: p2Doc1.id,
        testName: 'TSH',
        normalizedKey: 'tsh',
        numericValue: 5.8,
        valueText: '5.8',
        unit: 'mIU/L',
        referenceRangeMin: 0.4,
        referenceRangeMax: 4.0,
        referenceRangeText: '0.4 - 4.0 mIU/L',
        isAbnormal: true,
        testDate: daysFromNow(-28),
        extractionConfidence: 0.98,
        verificationStatus: ObservationVerificationStatus.VERIFIED,
        verifiedById: doctor.id,
        verifiedAt: new Date(),
      }),
    ]);

    // Index document chunks with Gemini embeddings if GEMINI_API_KEY is configured
    if (env.GEMINI_API_KEY) {
      for (const doc of [p1Doc1, p1Doc2, p2Doc1]) {
        const count = await indexDocumentChunks(doc);
        console.log(`Indexed ${count} pgvector chunk(s) for "${doc.title}"`);
      }
    } else {
      console.log(
        'GEMINI_API_KEY not set — skipped pgvector embedding generation during seed. Run POST /api/ai/reindex/:documentId after setting GEMINI_API_KEY.',
      );
    }

    console.log('Synthetic seed completed successfully.');
    console.log('Demo Login -> Email: dr.elena.vance@clinic.demo | Password: DemoDoctor@2026');
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
