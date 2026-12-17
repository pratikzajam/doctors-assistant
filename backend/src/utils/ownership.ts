import { AppDataSource } from '../config/data-source';
import { Patient } from '../entities/patient.entity';
import { UserRole } from '../entities/enums';
import { ForbiddenError, NotFoundError } from './errors';

export async function verifyPatientAccess(
  patientId: string,
  userId: string,
  userRole: UserRole,
): Promise<Patient> {
  const patientRepo = AppDataSource.getRepository(Patient);
  const patient = await patientRepo.findOne({ where: { id: patientId } });

  if (!patient) {
    throw new NotFoundError('Patient not found');
  }

  if (userRole !== UserRole.ADMIN && patient.doctorId !== userId) {
    throw new ForbiddenError('You do not have access to this patient record');
  }

  return patient;
}
