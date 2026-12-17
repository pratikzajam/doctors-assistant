import { AppDataSource } from '../../config/data-source';
import { Consultation } from '../../entities/consultation.entity';
import { MedicalDocument } from '../../entities/medical-document.entity';
import { DocumentProcessingStatus, DocumentType, UserRole } from '../../entities/enums';
import { normalizeMimeType, validateFileMagicBytes } from '../../middleware/upload.middleware';
import { extractMedicalDocumentWithGemini } from '../../services/gemini.service';
import {
  createSignedDocumentUrl,
  deleteDocumentFromStorage,
  downloadDocumentFromStorage,
  uploadDocumentToStorage,
} from '../../services/supabase.service';
import { indexDocumentChunks } from '../../services/vector.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { verifyPatientAccess } from '../../utils/ownership';
import { syncObservationsFromDocument } from '../observations/observations.service';
import { ReviewDocumentInput, UploadDocumentBody } from './documents.schema';

async function verifyDocumentAccess(
  documentId: string,
  userId: string,
  userRole: UserRole,
): Promise<MedicalDocument> {
  const docRepo = AppDataSource.getRepository(MedicalDocument);
  const doc = await docRepo.findOne({
    where: { id: documentId },
    relations: { patient: true, consultation: true },
  });

  if (!doc) {
    throw new NotFoundError('Medical document not found');
  }

  if (userRole !== UserRole.ADMIN && doc.patient.doctorId !== userId) {
    throw new ForbiddenError('You do not have access to this medical document');
  }

  return doc;
}

function sanitizeDocument(doc: MedicalDocument) {
  return {
    ...doc,
    patient: doc.patient
      ? {
          id: doc.patient.id,
          patientCode: doc.patient.patientCode,
          fullName: doc.patient.fullName,
        }
      : undefined,
    consultation: doc.consultation
      ? {
          id: doc.consultation.id,
          consultationDate: doc.consultation.consultationDate,
          chiefComplaint: doc.consultation.chiefComplaint,
        }
      : undefined,
  };
}

export async function listDocuments(
  userId: string,
  userRole: UserRole,
  filters: {
    patientId?: string;
    status?: DocumentProcessingStatus;
    type?: DocumentType;
  },
) {
  if (filters.patientId) {
    await verifyPatientAccess(filters.patientId, userId, userRole);
  }

  const docRepo = AppDataSource.getRepository(MedicalDocument);
  const qb = docRepo
    .createQueryBuilder('doc')
    .leftJoinAndSelect('doc.patient', 'patient')
    .leftJoinAndSelect('doc.consultation', 'consultation');

  if (userRole !== UserRole.ADMIN) {
    qb.where('patient.doctor_id = :userId', { userId });
  }

  if (filters.patientId) {
    qb.andWhere('doc.patient_id = :patientId', { patientId: filters.patientId });
  }
  if (filters.status) {
    qb.andWhere('doc.processing_status = :status', { status: filters.status });
  }
  if (filters.type) {
    qb.andWhere('doc.document_type = :type', { type: filters.type });
  }

  qb.orderBy('doc.createdAt', 'DESC');

  const docs = await qb.getMany();
  return docs.map(sanitizeDocument);
}

export async function uploadDocument(params: {
  file: Express.Multer.File;
  body: UploadDocumentBody;
  userId: string;
  userRole: UserRole;
}) {
  const { file, body, userId, userRole } = params;

  const normalizedMime = normalizeMimeType(file.mimetype.toLowerCase());
  if (!validateFileMagicBytes(file.buffer, normalizedMime)) {
    throw new BadRequestError(
      'File signature does not match the declared PDF/JPG/PNG file type.',
    );
  }

  await verifyPatientAccess(body.patientId, userId, userRole);

  let consultationId: string | null = null;
  if (body.consultationId) {
    const consultationRepo = AppDataSource.getRepository(Consultation);
    const consultation = await consultationRepo.findOne({
      where: { id: body.consultationId, patientId: body.patientId },
    });
    if (!consultation) {
      throw new BadRequestError('Specified consultation does not belong to this patient');
    }
    consultationId = consultation.id;
  }

  const storagePath = await uploadDocumentToStorage({
    patientId: body.patientId,
    originalFileName: file.originalname,
    buffer: file.buffer,
    mimeType: normalizedMime,
  });

  const docRepo = AppDataSource.getRepository(MedicalDocument);
  const created = docRepo.create({
    patientId: body.patientId,
    consultationId,
    uploadedById: userId,
    title: body.title || file.originalname,
    documentType: body.documentType,
    originalFileName: file.originalname,
    mimeType: normalizedMime,
    fileSizeBytes: file.size,
    storagePath,
    processingStatus: DocumentProcessingStatus.PENDING,
    reportDate: body.reportDate ? body.reportDate : null,
  });

  const saved = await docRepo.save(created);

  if (body.autoProcess !== 'false') {
    try {
      return await processDocument(saved.id, userId, userRole, file.buffer);
    } catch {
      // processDocument already records FAILED status & processingError on the document
      return getDocumentById(saved.id, userId, userRole);
    }
  }

  return getDocumentById(saved.id, userId, userRole);
}

export async function processDocument(
  documentId: string,
  userId: string,
  userRole: UserRole,
  inMemoryBuffer?: Buffer,
) {
  const docRepo = AppDataSource.getRepository(MedicalDocument);
  const doc = await verifyDocumentAccess(documentId, userId, userRole);

  doc.processingStatus = DocumentProcessingStatus.PROCESSING;
  doc.processingError = null;
  await docRepo.save(doc);

  try {
    const buffer = inMemoryBuffer ?? (await downloadDocumentFromStorage(doc.storagePath));

    const extraction = await extractMedicalDocumentWithGemini({
      buffer,
      mimeType: doc.mimeType,
      fileName: doc.originalFileName,
      documentType: doc.documentType,
    });

    doc.rawExtractedText = extraction.rawText;
    doc.structuredExtraction = {
      documentSummary: extraction.documentSummary,
      observations: extraction.observations,
      medications: extraction.medications,
      diagnosesOrImpressions: extraction.diagnosesOrImpressions,
    };
    doc.uncertaintyFlags = extraction.uncertaintyFlags;
    if (!doc.reportDate && extraction.reportDate) {
      doc.reportDate = extraction.reportDate;
    }
    doc.processingStatus = DocumentProcessingStatus.NEEDS_REVIEW;
    doc.processingError = null;

    await docRepo.save(doc);

    await syncObservationsFromDocument({
      document: doc,
      extractedObservations: extraction.observations,
      fallbackReportDate: doc.reportDate,
    });

    try {
      await indexDocumentChunks(doc);
    } catch (embedErr) {
      console.warn(
        `Warning: failed to generate pgvector embeddings for document ${doc.id}:`,
        embedErr,
      );
    }

    return getDocumentById(doc.id, userId, userRole);
  } catch (error) {
    doc.processingStatus = DocumentProcessingStatus.FAILED;
    doc.processingError =
      error instanceof Error ? error.message : 'Document processing failed';
    await docRepo.save(doc);
    throw error;
  }
}

export async function getDocumentById(
  documentId: string,
  userId: string,
  userRole: UserRole,
) {
  const doc = await verifyDocumentAccess(documentId, userId, userRole);
  return sanitizeDocument(doc);
}

export async function getDocumentFileUrl(
  documentId: string,
  userId: string,
  userRole: UserRole,
) {
  const doc = await verifyDocumentAccess(documentId, userId, userRole);
  const signedUrl = await createSignedDocumentUrl(doc.storagePath, 900);
  return {
    signedUrl,
    expiresInSeconds: 900,
    mimeType: doc.mimeType,
    originalFileName: doc.originalFileName,
  };
}

export async function reviewDocument(
  documentId: string,
  userId: string,
  userRole: UserRole,
  input: ReviewDocumentInput,
) {
  const docRepo = AppDataSource.getRepository(MedicalDocument);
  const doc = await verifyDocumentAccess(documentId, userId, userRole);

  if (input.title !== undefined) doc.title = input.title;
  if (input.documentType !== undefined) doc.documentType = input.documentType;
  if (input.reportDate !== undefined) {
    doc.reportDate = input.reportDate ? input.reportDate : null;
  }
  if (input.rawExtractedText !== undefined) {
    doc.rawExtractedText = input.rawExtractedText;
  }
  if (input.structuredExtraction !== undefined) {
    doc.structuredExtraction = input.structuredExtraction;
  }
  if (input.uncertaintyFlags !== undefined) {
    doc.uncertaintyFlags = input.uncertaintyFlags;
  }

  doc.processingStatus = input.processingStatus;
  doc.reviewedAt = new Date();
  doc.reviewedById = userId;

  await docRepo.save(doc);

  try {
    await indexDocumentChunks(doc);
  } catch (embedErr) {
    console.warn(
      `Warning: failed to refresh pgvector embeddings for document ${doc.id}:`,
      embedErr,
    );
  }

  return getDocumentById(doc.id, userId, userRole);
}

export async function deleteDocument(
  documentId: string,
  userId: string,
  userRole: UserRole,
) {
  const doc = await verifyDocumentAccess(documentId, userId, userRole);
  const storagePath = doc.storagePath;
  await AppDataSource.getRepository(MedicalDocument).remove(doc);
  await deleteDocumentFromStorage(storagePath);
}
