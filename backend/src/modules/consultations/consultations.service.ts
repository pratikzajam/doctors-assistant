import { AppDataSource } from '../../config/data-source';
import { Consultation } from '../../entities/consultation.entity';
import { ClinicalFinding } from '../../entities/clinical-finding.entity';
import { UserRole } from '../../entities/enums';
import { ForbiddenError, NotFoundError } from '../../utils/errors';
import { verifyPatientAccess } from '../../utils/ownership';
import {
  ClinicalFindingInput,
  CreateConsultationInput,
  UpdateClinicalFindingInput,
  UpdateConsultationInput,
} from './consultations.schema';

async function verifyConsultationAccess(
  consultationId: string,
  userId: string,
  userRole: UserRole,
): Promise<Consultation> {
  const consultationRepo = AppDataSource.getRepository(Consultation);
  const consultation = await consultationRepo.findOne({
    where: { id: consultationId },
    relations: { patient: true, clinicalFindings: true, doctor: true },
  });

  if (!consultation) {
    throw new NotFoundError('Consultation not found');
  }

  if (
    userRole !== UserRole.ADMIN &&
    consultation.patient.doctorId !== userId &&
    consultation.doctorId !== userId
  ) {
    throw new ForbiddenError('You do not have access to this consultation');
  }

  return consultation;
}

function sanitizeConsultation(c: Consultation) {
  return {
    ...c,
    doctor: c.doctor
      ? { id: c.doctor.id, fullName: c.doctor.fullName, specialization: c.doctor.specialization }
      : undefined,
    patient: c.patient
      ? {
          id: c.patient.id,
          patientCode: c.patient.patientCode,
          fullName: c.patient.fullName,
        }
      : undefined,
  };
}

export async function listConsultations(
  userId: string,
  userRole: UserRole,
  filters: { patientId?: string; q?: string },
) {
  if (filters.patientId) {
    await verifyPatientAccess(filters.patientId, userId, userRole);
  }

  const consultationRepo = AppDataSource.getRepository(Consultation);
  const qb = consultationRepo
    .createQueryBuilder('consultation')
    .leftJoinAndSelect('consultation.patient', 'patient')
    .leftJoinAndSelect('consultation.doctor', 'doctor')
    .leftJoinAndSelect('consultation.clinicalFindings', 'clinicalFindings');

  if (userRole !== UserRole.ADMIN) {
    qb.where('patient.doctor_id = :userId', { userId });
  }

  if (filters.patientId) {
    qb.andWhere('consultation.patient_id = :patientId', { patientId: filters.patientId });
  }

  if (filters.q && filters.q.trim().length > 0) {
    const term = `%${filters.q.trim()}%`;
    qb.andWhere(
      '(consultation.chief_complaint ILIKE :term OR consultation.doctors_notes ILIKE :term OR patient.full_name ILIKE :term OR patient.patient_code ILIKE :term)',
      { term },
    );
  }

  qb.orderBy('consultation.consultationDate', 'DESC').addOrderBy(
    'consultation.createdAt',
    'DESC',
  );

  const items = await qb.getMany();
  return items.map(sanitizeConsultation);
}

export async function createConsultation(
  userId: string,
  userRole: UserRole,
  input: CreateConsultationInput,
) {
  await verifyPatientAccess(input.patientId, userId, userRole);

  const savedId = await AppDataSource.transaction(async (manager) => {
    const consultationRepo = manager.getRepository(Consultation);
    const findingRepo = manager.getRepository(ClinicalFinding);

    const consultation = consultationRepo.create({
      patientId: input.patientId,
      doctorId: userId,
      consultationDate: new Date(input.consultationDate),
      chiefComplaint: input.chiefComplaint,
      symptoms: input.symptoms ?? [],
      doctorsNotes: input.doctorsNotes ? input.doctorsNotes : null,
      diagnoses: input.diagnoses ?? [],
      prescribedMedications: input.prescribedMedications ?? [],
      followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
    });

    const saved = await consultationRepo.save(consultation);

    if (input.clinicalFindings && input.clinicalFindings.length > 0) {
      const findingEntities = input.clinicalFindings.map((f) =>
        findingRepo.create({
          consultationId: saved.id,
          patientId: input.patientId,
          category: f.category,
          title: f.title,
          description: f.description,
          severity: f.severity ?? null,
          recordedAt: f.recordedAt ? new Date(f.recordedAt) : saved.consultationDate,
        }),
      );
      await findingRepo.save(findingEntities);
    }

    return saved.id;
  });

  const created = await verifyConsultationAccess(savedId, userId, userRole);
  return sanitizeConsultation(created);
}

export async function getConsultationById(
  consultationId: string,
  userId: string,
  userRole: UserRole,
) {
  const consultation = await verifyConsultationAccess(consultationId, userId, userRole);
  return sanitizeConsultation(consultation);
}

export async function updateConsultation(
  consultationId: string,
  userId: string,
  userRole: UserRole,
  input: UpdateConsultationInput,
) {
  const consultationRepo = AppDataSource.getRepository(Consultation);
  const consultation = await verifyConsultationAccess(consultationId, userId, userRole);

  if (input.consultationDate !== undefined) {
    consultation.consultationDate = new Date(input.consultationDate);
  }
  if (input.chiefComplaint !== undefined) {
    consultation.chiefComplaint = input.chiefComplaint;
  }
  if (input.symptoms !== undefined) {
    consultation.symptoms = input.symptoms;
  }
  if (input.doctorsNotes !== undefined) {
    consultation.doctorsNotes = input.doctorsNotes ? input.doctorsNotes : null;
  }
  if (input.diagnoses !== undefined) {
    consultation.diagnoses = input.diagnoses;
  }
  if (input.prescribedMedications !== undefined) {
    consultation.prescribedMedications = input.prescribedMedications;
  }
  if (input.followUpDate !== undefined) {
    consultation.followUpDate = input.followUpDate ? new Date(input.followUpDate) : null;
  }

  await consultationRepo.save(consultation);
  const updated = await verifyConsultationAccess(consultationId, userId, userRole);
  return sanitizeConsultation(updated);
}

export async function deleteConsultation(
  consultationId: string,
  userId: string,
  userRole: UserRole,
) {
  const consultation = await verifyConsultationAccess(consultationId, userId, userRole);
  await AppDataSource.getRepository(Consultation).remove(consultation);
}

export async function addClinicalFinding(
  consultationId: string,
  userId: string,
  userRole: UserRole,
  input: ClinicalFindingInput,
) {
  const consultation = await verifyConsultationAccess(consultationId, userId, userRole);
  const findingRepo = AppDataSource.getRepository(ClinicalFinding);

  const finding = findingRepo.create({
    consultationId: consultation.id,
    patientId: consultation.patientId,
    category: input.category,
    title: input.title,
    description: input.description,
    severity: input.severity ?? null,
    recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
  });

  return findingRepo.save(finding);
}

export async function updateClinicalFinding(
  consultationId: string,
  findingId: string,
  userId: string,
  userRole: UserRole,
  input: UpdateClinicalFindingInput,
) {
  await verifyConsultationAccess(consultationId, userId, userRole);
  const findingRepo = AppDataSource.getRepository(ClinicalFinding);

  const finding = await findingRepo.findOne({
    where: { id: findingId, consultationId },
  });
  if (!finding) {
    throw new NotFoundError('Clinical finding not found');
  }

  if (input.category !== undefined) finding.category = input.category;
  if (input.title !== undefined) finding.title = input.title;
  if (input.description !== undefined) finding.description = input.description;
  if (input.severity !== undefined) finding.severity = input.severity ?? null;
  if (input.recordedAt !== undefined) finding.recordedAt = new Date(input.recordedAt);

  return findingRepo.save(finding);
}

export async function deleteClinicalFinding(
  consultationId: string,
  findingId: string,
  userId: string,
  userRole: UserRole,
) {
  await verifyConsultationAccess(consultationId, userId, userRole);
  const findingRepo = AppDataSource.getRepository(ClinicalFinding);

  const finding = await findingRepo.findOne({
    where: { id: findingId, consultationId },
  });
  if (!finding) {
    throw new NotFoundError('Clinical finding not found');
  }

  await findingRepo.remove(finding);
}
