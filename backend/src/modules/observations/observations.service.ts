import { AppDataSource } from '../../config/data-source';
import { Consultation } from '../../entities/consultation.entity';
import { MedicalDocument } from '../../entities/medical-document.entity';
import { MedicalObservation } from '../../entities/medical-observation.entity';
import { ObservationVerificationStatus, UserRole } from '../../entities/enums';
import { ExtractedObservationItem } from '../../services/gemini.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import {
  computeIsAbnormal,
  normalizeObservationKey,
  parseNumericIfPossible,
} from '../../utils/normalize';
import { verifyPatientAccess } from '../../utils/ownership';
import { CreateObservationInput, UpdateObservationInput } from './observations.schema';

async function verifyObservationAccess(
  observationId: string,
  userId: string,
  userRole: UserRole,
): Promise<MedicalObservation> {
  const obsRepo = AppDataSource.getRepository(MedicalObservation);
  const obs = await obsRepo.findOne({
    where: { id: observationId },
    relations: { patient: true, document: true },
  });

  if (!obs) {
    throw new NotFoundError('Medical observation not found');
  }

  if (userRole !== UserRole.ADMIN && obs.patient.doctorId !== userId) {
    throw new ForbiddenError('You do not have access to this medical observation');
  }

  return obs;
}

function sanitizeObservation(obs: MedicalObservation) {
  return {
    ...obs,
    patient: obs.patient
      ? {
          id: obs.patient.id,
          patientCode: obs.patient.patientCode,
          fullName: obs.patient.fullName,
        }
      : undefined,
    document: obs.document
      ? {
          id: obs.document.id,
          title: obs.document.title,
          documentType: obs.document.documentType,
        }
      : undefined,
  };
}

export async function listObservations(
  userId: string,
  userRole: UserRole,
  filters: {
    patientId?: string;
    testKey?: string;
    abnormalOnly?: boolean;
    status?: ObservationVerificationStatus;
  },
) {
  if (filters.patientId) {
    await verifyPatientAccess(filters.patientId, userId, userRole);
  }

  const obsRepo = AppDataSource.getRepository(MedicalObservation);
  const qb = obsRepo
    .createQueryBuilder('obs')
    .leftJoinAndSelect('obs.patient', 'patient')
    .leftJoinAndSelect('obs.document', 'document');

  if (userRole !== UserRole.ADMIN) {
    qb.where('patient.doctor_id = :userId', { userId });
  }

  if (filters.patientId) {
    qb.andWhere('obs.patient_id = :patientId', { patientId: filters.patientId });
  }
  if (filters.testKey) {
    qb.andWhere(
      '(obs.normalized_key ILIKE :testKey OR obs.test_name ILIKE :testKey)',
      { testKey: `%${filters.testKey}%` },
    );
  }
  if (filters.abnormalOnly) {
    qb.andWhere('obs.is_abnormal = true');
  }
  if (filters.status) {
    qb.andWhere('obs.verification_status = :status', { status: filters.status });
  }

  qb.orderBy('obs.testDate', 'DESC').addOrderBy('obs.createdAt', 'DESC');

  const items = await qb.getMany();
  return items.map(sanitizeObservation);
}

export async function createObservation(
  userId: string,
  userRole: UserRole,
  input: CreateObservationInput,
) {
  await verifyPatientAccess(input.patientId, userId, userRole);

  if (input.consultationId) {
    const consultation = await AppDataSource.getRepository(Consultation).findOne({
      where: { id: input.consultationId, patientId: input.patientId },
    });
    if (!consultation) {
      throw new BadRequestError('Specified consultation does not belong to this patient');
    }
  }

  if (input.documentId) {
    const doc = await AppDataSource.getRepository(MedicalDocument).findOne({
      where: { id: input.documentId, patientId: input.patientId },
    });
    if (!doc) {
      throw new BadRequestError('Specified document does not belong to this patient');
    }
  }

  const obsRepo = AppDataSource.getRepository(MedicalObservation);
  const numericValue = parseNumericIfPossible(input.numericValue, input.valueText);
  const normalizedKey = normalizeObservationKey(input.testName);
  const isAbnormal = computeIsAbnormal(
    numericValue,
    input.referenceRangeMin,
    input.referenceRangeMax,
  );

  const isVerified =
    input.verificationStatus === ObservationVerificationStatus.VERIFIED ||
    input.verificationStatus === ObservationVerificationStatus.CORRECTED;

  const created = obsRepo.create({
    patientId: input.patientId,
    consultationId: input.consultationId ?? null,
    documentId: input.documentId ?? null,
    testName: input.testName,
    normalizedKey,
    numericValue,
    valueText: input.valueText ?? (numericValue !== null ? String(numericValue) : null),
    unit: input.unit ?? null,
    referenceRangeMin: input.referenceRangeMin ?? null,
    referenceRangeMax: input.referenceRangeMax ?? null,
    referenceRangeText: input.referenceRangeText ?? null,
    isAbnormal,
    testDate: new Date(input.testDate),
    extractionConfidence: 1.0,
    uncertaintyReason: input.uncertaintyReason ?? null,
    verificationStatus: input.verificationStatus,
    verifiedById: isVerified ? userId : null,
    verifiedAt: isVerified ? new Date() : null,
  });

  const saved = await obsRepo.save(created);
  const fetched = await verifyObservationAccess(saved.id, userId, userRole);
  return sanitizeObservation(fetched);
}

export async function updateObservation(
  observationId: string,
  userId: string,
  userRole: UserRole,
  input: UpdateObservationInput,
) {
  const obsRepo = AppDataSource.getRepository(MedicalObservation);
  const obs = await verifyObservationAccess(observationId, userId, userRole);

  if (input.testName !== undefined) {
    obs.testName = input.testName;
    obs.normalizedKey = normalizeObservationKey(input.testName);
  }
  if (input.numericValue !== undefined) {
    obs.numericValue = input.numericValue;
  }
  if (input.valueText !== undefined) {
    obs.valueText = input.valueText;
  }
  if (input.unit !== undefined) {
    obs.unit = input.unit;
  }
  if (input.referenceRangeMin !== undefined) {
    obs.referenceRangeMin = input.referenceRangeMin;
  }
  if (input.referenceRangeMax !== undefined) {
    obs.referenceRangeMax = input.referenceRangeMax;
  }
  if (input.referenceRangeText !== undefined) {
    obs.referenceRangeText = input.referenceRangeText;
  }
  if (input.testDate !== undefined) {
    obs.testDate = new Date(input.testDate);
  }
  if (input.uncertaintyReason !== undefined) {
    obs.uncertaintyReason = input.uncertaintyReason;
  }

  obs.numericValue = parseNumericIfPossible(obs.numericValue, obs.valueText);
  obs.isAbnormal = computeIsAbnormal(
    obs.numericValue,
    obs.referenceRangeMin,
    obs.referenceRangeMax,
  );

  if (input.verificationStatus !== undefined) {
    obs.verificationStatus = input.verificationStatus;
    if (
      input.verificationStatus === ObservationVerificationStatus.VERIFIED ||
      input.verificationStatus === ObservationVerificationStatus.CORRECTED
    ) {
      obs.verifiedById = userId;
      obs.verifiedAt = new Date();
    }
  }

  await obsRepo.save(obs);
  const refreshed = await verifyObservationAccess(obs.id, userId, userRole);
  return sanitizeObservation(refreshed);
}

export async function deleteObservation(
  observationId: string,
  userId: string,
  userRole: UserRole,
) {
  const obs = await verifyObservationAccess(observationId, userId, userRole);
  await AppDataSource.getRepository(MedicalObservation).remove(obs);
}

export interface ObservationTrendPoint {
  id: string;
  testDate: string;
  numericValue: number | null;
  valueText: string | null;
  unit: string | null;
  referenceRangeText: string | null;
  isAbnormal: boolean | null;
  verificationStatus: ObservationVerificationStatus;
  documentId: string | null;
  documentTitle: string | null;
}

export interface ObservationTrendSeries {
  normalizedKey: string;
  displayName: string;
  unit: string | null;
  latestValue: number | null;
  latestValueText: string | null;
  latestDate: string;
  previousValue: number | null;
  delta: number | null;
  isLatestAbnormal: boolean | null;
  points: ObservationTrendPoint[];
}

export async function getPatientObservationTrends(
  patientId: string,
  userId: string,
  userRole: UserRole,
  testKey?: string,
): Promise<ObservationTrendSeries[]> {
  await verifyPatientAccess(patientId, userId, userRole);

  const obsRepo = AppDataSource.getRepository(MedicalObservation);
  const qb = obsRepo
    .createQueryBuilder('obs')
    .leftJoinAndSelect('obs.document', 'document')
    .where('obs.patient_id = :patientId', { patientId });

  if (testKey && testKey.trim().length > 0) {
    qb.andWhere('obs.normalized_key = :normalizedKey', {
      normalizedKey: normalizeObservationKey(testKey),
    });
  }

  qb.orderBy('obs.testDate', 'ASC').addOrderBy('obs.createdAt', 'ASC');

  const rows = await qb.getMany();
  const grouped = new Map<string, MedicalObservation[]>();

  for (const row of rows) {
    const existing = grouped.get(row.normalizedKey) ?? [];
    existing.push(row);
    grouped.set(row.normalizedKey, existing);
  }

  const seriesList: ObservationTrendSeries[] = [];

  for (const [normalizedKey, items] of grouped.entries()) {
    const latest = items[items.length - 1];
    const previous = items.length > 1 ? items[items.length - 2] : null;
    const delta =
      latest.numericValue !== null &&
      previous?.numericValue !== null &&
      previous?.numericValue !== undefined
        ? Number((latest.numericValue - previous.numericValue).toFixed(4))
        : null;

    seriesList.push({
      normalizedKey,
      displayName: latest.testName,
      unit: latest.unit,
      latestValue: latest.numericValue,
      latestValueText: latest.valueText,
      latestDate: latest.testDate.toISOString(),
      previousValue: previous?.numericValue ?? null,
      delta,
      isLatestAbnormal: latest.isAbnormal,
      points: items.map((item) => ({
        id: item.id,
        testDate: item.testDate.toISOString(),
        numericValue: item.numericValue,
        valueText: item.valueText,
        unit: item.unit,
        referenceRangeText: item.referenceRangeText,
        isAbnormal: item.isAbnormal,
        verificationStatus: item.verificationStatus,
        documentId: item.documentId,
        documentTitle: item.document?.title ?? null,
      })),
    });
  }

  return seriesList.sort(
    (a, b) => new Date(b.latestDate).getTime() - new Date(a.latestDate).getTime(),
  );
}

/**
 * Syncs extracted observations from a processed MedicalDocument into `medical_observations`.
 * Replaces any prior UNVERIFIED/FLAGGED observations for that document while keeping
 * doctor-verified or corrected observations intact.
 */
export async function syncObservationsFromDocument(params: {
  document: MedicalDocument;
  extractedObservations: ExtractedObservationItem[];
  fallbackReportDate: string | null;
}) {
  const { document, extractedObservations, fallbackReportDate } = params;

  await AppDataSource.transaction(async (manager) => {
    const obsRepo = manager.getRepository(MedicalObservation);

    await obsRepo
      .createQueryBuilder()
      .delete()
      .from(MedicalObservation)
      .where('document_id = :documentId', { documentId: document.id })
      .andWhere('verification_status IN (:...statuses)', {
        statuses: [
          ObservationVerificationStatus.UNVERIFIED,
          ObservationVerificationStatus.FLAGGED,
        ],
      })
      .execute();

    if (!extractedObservations || extractedObservations.length === 0) {
      return;
    }

    const fallbackDate = fallbackReportDate
      ? new Date(`${fallbackReportDate}T00:00:00Z`)
      : document.createdAt ?? new Date();

    const entities: MedicalObservation[] = [];

    for (const item of extractedObservations) {
      const parsedDate =
        item.testDate && !Number.isNaN(Date.parse(item.testDate))
          ? new Date(item.testDate)
          : fallbackDate;

      const numericValue = parseNumericIfPossible(item.numericValue, item.valueText);
      const isAbnormal = computeIsAbnormal(
        numericValue,
        item.referenceRangeMin,
        item.referenceRangeMax,
      );

      const isUncertain =
        Boolean(item.uncertain) ||
        (item.confidence !== null && item.confidence !== undefined && item.confidence < 0.75);

      entities.push(
        obsRepo.create({
          patientId: document.patientId,
          consultationId: document.consultationId,
          documentId: document.id,
          testName: item.testName,
          normalizedKey: normalizeObservationKey(item.testName),
          numericValue,
          valueText:
            item.valueText ?? (numericValue !== null ? String(numericValue) : null),
          unit: item.unit ?? null,
          referenceRangeMin: item.referenceRangeMin ?? null,
          referenceRangeMax: item.referenceRangeMax ?? null,
          referenceRangeText: item.referenceRangeText ?? null,
          isAbnormal,
          testDate: parsedDate,
          extractionConfidence: item.confidence ?? null,
          uncertaintyReason: item.uncertaintyReason ?? null,
          verificationStatus: isUncertain
            ? ObservationVerificationStatus.FLAGGED
            : ObservationVerificationStatus.UNVERIFIED,
        }),
      );
    }

    await obsRepo.save(entities);
  });
}
