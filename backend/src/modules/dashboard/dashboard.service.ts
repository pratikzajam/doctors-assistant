import { AppDataSource } from '../../config/data-source';
import { Consultation } from '../../entities/consultation.entity';
import { MedicalDocument } from '../../entities/medical-document.entity';
import { MedicalObservation } from '../../entities/medical-observation.entity';
import { Patient } from '../../entities/patient.entity';
import { DocumentProcessingStatus, UserRole } from '../../entities/enums';

export async function getDashboardSummary(userId: string, userRole: UserRole) {
  const patientRepo = AppDataSource.getRepository(Patient);
  const consultationRepo = AppDataSource.getRepository(Consultation);
  const documentRepo = AppDataSource.getRepository(MedicalDocument);
  const observationRepo = AppDataSource.getRepository(MedicalObservation);

  const isAdmin = userRole === UserRole.ADMIN;

  // Total patients
  const patientsQb = patientRepo.createQueryBuilder('p');
  if (!isAdmin) patientsQb.where('p.doctor_id = :userId', { userId });
  const totalPatients = await patientsQb.getCount();

  // Total & recent consultations
  const consultBaseQb = consultationRepo
    .createQueryBuilder('c')
    .leftJoinAndSelect('c.patient', 'patient');
  if (!isAdmin) consultBaseQb.where('patient.doctor_id = :userId', { userId });

  const totalConsultations = await consultBaseQb.getCount();
  const recentConsultations = await consultBaseQb
    .clone()
    .orderBy('c.consultationDate', 'DESC')
    .take(5)
    .getMany();

  // Upcoming follow-ups (>= start of today UTC)
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const followUpQb = consultationRepo
    .createQueryBuilder('c')
    .leftJoinAndSelect('c.patient', 'patient')
    .where('c.follow_up_date IS NOT NULL')
    .andWhere('c.follow_up_date >= :startOfToday', { startOfToday });
  if (!isAdmin) followUpQb.andWhere('patient.doctor_id = :userId', { userId });

  const upcomingFollowUpsCount = await followUpQb.getCount();
  const upcomingFollowUps = await followUpQb
    .clone()
    .orderBy('c.followUpDate', 'ASC')
    .take(6)
    .getMany();

  // Documents stats & recent documents
  const docBaseQb = documentRepo
    .createQueryBuilder('d')
    .leftJoinAndSelect('d.patient', 'patient');
  if (!isAdmin) docBaseQb.where('patient.doctor_id = :userId', { userId });

  const totalDocuments = await docBaseQb.getCount();
  const documentsNeedingReview = await docBaseQb
    .clone()
    .andWhere('d.processing_status = :status', {
      status: DocumentProcessingStatus.NEEDS_REVIEW,
    })
    .getCount();

  const recentDocuments = await docBaseQb
    .clone()
    .orderBy('d.createdAt', 'DESC')
    .take(5)
    .getMany();

  // Abnormal observations count
  const obsQb = observationRepo
    .createQueryBuilder('o')
    .leftJoin('o.patient', 'patient')
    .where('o.is_abnormal = true');
  if (!isAdmin) obsQb.andWhere('patient.doctor_id = :userId', { userId });
  const abnormalObservationsCount = await obsQb.getCount();

  return {
    stats: {
      totalPatients,
      totalConsultations,
      totalDocuments,
      documentsNeedingReview,
      abnormalObservationsCount,
      upcomingFollowUpsCount,
    },
    recentConsultations: recentConsultations.map((c) => ({
      id: c.id,
      patientId: c.patientId,
      consultationDate: c.consultationDate,
      chiefComplaint: c.chiefComplaint,
      diagnoses: c.diagnoses,
      followUpDate: c.followUpDate,
      patient: c.patient
        ? {
            id: c.patient.id,
            patientCode: c.patient.patientCode,
            fullName: c.patient.fullName,
          }
        : undefined,
    })),
    recentDocuments: recentDocuments.map((d) => ({
      id: d.id,
      patientId: d.patientId,
      title: d.title,
      documentType: d.documentType,
      processingStatus: d.processingStatus,
      uncertaintyCount: d.uncertaintyFlags?.length ?? 0,
      reportDate: d.reportDate,
      createdAt: d.createdAt,
      patient: d.patient
        ? {
            id: d.patient.id,
            patientCode: d.patient.patientCode,
            fullName: d.patient.fullName,
          }
        : undefined,
    })),
    upcomingFollowUps: upcomingFollowUps.map((c) => ({
      id: c.id,
      patientId: c.patientId,
      consultationDate: c.consultationDate,
      followUpDate: c.followUpDate,
      chiefComplaint: c.chiefComplaint,
      patient: c.patient
        ? {
            id: c.patient.id,
            patientCode: c.patient.patientCode,
            fullName: c.patient.fullName,
          }
        : undefined,
    })),
  };
}
