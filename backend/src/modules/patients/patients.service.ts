import { AppDataSource } from '../../config/data-source';
import { Patient } from '../../entities/patient.entity';
import { Consultation } from '../../entities/consultation.entity';
import { MedicalDocument } from '../../entities/medical-document.entity';
import { MedicalObservation } from '../../entities/medical-observation.entity';
import { UserRole } from '../../entities/enums';
import { deleteDocumentsFromStorage } from '../../services/supabase.service';
import { ConflictError } from '../../utils/errors';
import { verifyPatientAccess } from '../../utils/ownership';
import { CreatePatientInput, UpdatePatientInput } from './patients.schema';

async function generateUniquePatientCode(): Promise<string> {
  const patientRepo = AppDataSource.getRepository(Patient);
  const count = await patientRepo.count();
  let candidateNum = 1001 + count;

  for (let i = 0; i < 20; i += 1) {
    const code = `PAT-${candidateNum + i}`;
    const existing = await patientRepo.findOne({ where: { patientCode: code } });
    if (!existing) {
      return code;
    }
  }

  return `PAT-${Date.now().toString().slice(-6)}`;
}

export async function listPatients(userId: string, userRole: UserRole, search?: string) {
  const patientRepo = AppDataSource.getRepository(Patient);
  const qb = patientRepo.createQueryBuilder('patient');

  if (userRole !== UserRole.ADMIN) {
    qb.where('patient.doctor_id = :userId', { userId });
  }

  if (search && search.trim().length > 0) {
    const term = `%${search.trim()}%`;
    const condition = '(patient.full_name ILIKE :term OR patient.patient_code ILIKE :term)';
    if (userRole !== UserRole.ADMIN) {
      qb.andWhere(condition, { term });
    } else {
      qb.where(condition, { term });
    }
  }

  qb.orderBy('patient.createdAt', 'DESC');

  return qb.getMany();
}

export async function createPatient(userId: string, input: CreatePatientInput) {
  const patientRepo = AppDataSource.getRepository(Patient);

  const patientCode = input.patientCode
    ? input.patientCode.toUpperCase()
    : await generateUniquePatientCode();

  const existingCode = await patientRepo.findOne({ where: { patientCode } });
  if (existingCode) {
    throw new ConflictError(`Patient ID "${patientCode}" is already in use`);
  }

  const patient = patientRepo.create({
    patientCode,
    doctorId: userId,
    fullName: input.fullName,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    phone: input.phone,
    email: input.email ? input.email : null,
    address: input.address ? input.address : null,
    bloodGroup: input.bloodGroup ? input.bloodGroup : null,
    knownAllergies: input.knownAllergies ?? [],
    existingConditions: input.existingConditions ?? [],
  });

  return patientRepo.save(patient);
}

export async function getPatientById(patientId: string, userId: string, userRole: UserRole) {
  return verifyPatientAccess(patientId, userId, userRole);
}

export async function updatePatient(
  patientId: string,
  userId: string,
  userRole: UserRole,
  input: UpdatePatientInput,
) {
  const patientRepo = AppDataSource.getRepository(Patient);
  const patient = await verifyPatientAccess(patientId, userId, userRole);

  if (input.fullName !== undefined) patient.fullName = input.fullName;
  if (input.dateOfBirth !== undefined) patient.dateOfBirth = input.dateOfBirth;
  if (input.gender !== undefined) patient.gender = input.gender;
  if (input.phone !== undefined) patient.phone = input.phone;
  if (input.email !== undefined) patient.email = input.email ? input.email : null;
  if (input.address !== undefined) patient.address = input.address ? input.address : null;
  if (input.bloodGroup !== undefined) patient.bloodGroup = input.bloodGroup ? input.bloodGroup : null;
  if (input.knownAllergies !== undefined) patient.knownAllergies = input.knownAllergies;
  if (input.existingConditions !== undefined) patient.existingConditions = input.existingConditions;

  return patientRepo.save(patient);
}

export interface TimelineEvent {
  id: string;
  eventType: 'CONSULTATION' | 'DOCUMENT' | 'OBSERVATION';
  date: string;
  title: string;
  summary: string;
  metadata: Record<string, unknown>;
}

export async function getPatientHistory(patientId: string, userId: string, userRole: UserRole) {
  const patient = await verifyPatientAccess(patientId, userId, userRole);

  const consultationRepo = AppDataSource.getRepository(Consultation);
  const documentRepo = AppDataSource.getRepository(MedicalDocument);
  const observationRepo = AppDataSource.getRepository(MedicalObservation);

  const [consultations, documents, observations] = await Promise.all([
    consultationRepo.find({
      where: { patientId },
      relations: { clinicalFindings: true, doctor: true },
      order: { consultationDate: 'DESC', createdAt: 'DESC' },
    }),
    documentRepo.find({
      where: { patientId },
      order: { createdAt: 'DESC' },
    }),
    observationRepo.find({
      where: { patientId },
      order: { testDate: 'DESC', createdAt: 'DESC' },
    }),
  ]);

  const sanitizedConsultations = consultations.map((c) => ({
    ...c,
    doctor: c.doctor
      ? { id: c.doctor.id, fullName: c.doctor.fullName, specialization: c.doctor.specialization }
      : undefined,
  }));

  const timeline: TimelineEvent[] = [
    ...sanitizedConsultations.map((c) => ({
      id: `consultation-${c.id}`,
      eventType: 'CONSULTATION' as const,
      date: c.consultationDate.toISOString(),
      title: c.chiefComplaint,
      summary:
        c.diagnoses.length > 0
          ? `Diagnoses: ${c.diagnoses.join(', ')}`
          : c.symptoms.length > 0
            ? `Symptoms: ${c.symptoms.join(', ')}`
            : 'Clinical consultation recorded',
      metadata: {
        consultationId: c.id,
        diagnoses: c.diagnoses,
        symptoms: c.symptoms,
        medicationsCount: c.prescribedMedications?.length ?? 0,
        findingsCount: c.clinicalFindings?.length ?? 0,
        followUpDate: c.followUpDate,
      },
    })),
    ...documents.map((d) => ({
      id: `document-${d.id}`,
      eventType: 'DOCUMENT' as const,
      date: (d.reportDate ? new Date(d.reportDate) : d.createdAt).toISOString(),
      title: d.title,
      summary: `${d.documentType.replace(/_/g, ' ')} • Status: ${d.processingStatus}`,
      metadata: {
        documentId: d.id,
        documentType: d.documentType,
        processingStatus: d.processingStatus,
        originalFileName: d.originalFileName,
      },
    })),
    ...observations.map((o) => ({
      id: `observation-${o.id}`,
      eventType: 'OBSERVATION' as const,
      date: o.testDate.toISOString(),
      title: `${o.testName}: ${o.numericValue ?? o.valueText ?? 'N/A'} ${o.unit ?? ''}`.trim(),
      summary: o.isAbnormal
        ? `Flagged abnormal (Ref: ${o.referenceRangeText ?? 'see range'})`
        : `Ref: ${o.referenceRangeText ?? 'not specified'} • ${o.verificationStatus}`,
      metadata: {
        observationId: o.id,
        testName: o.testName,
        numericValue: o.numericValue,
        unit: o.unit,
        isAbnormal: o.isAbnormal,
        verificationStatus: o.verificationStatus,
      },
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    patient,
    consultations: sanitizedConsultations,
    documents,
    observations,
    timeline,
  };
}

export async function deletePatient(patientId: string, userId: string, userRole: UserRole) {
  const patient = await verifyPatientAccess(patientId, userId, userRole);

  const documentRepo = AppDataSource.getRepository(MedicalDocument);
  const documents = await documentRepo.find({
    where: { patientId },
    select: { id: true, storagePath: true },
  });
  const storagePaths = documents.map((d) => d.storagePath).filter(Boolean);

  await AppDataSource.getRepository(Patient).remove(patient);
  await deleteDocumentsFromStorage(storagePaths);
}
