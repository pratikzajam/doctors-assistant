import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import { DocumentProcessingStatus, DocumentType } from '../../entities/enums';
import { BadRequestError } from '../../utils/errors';
import {
  deleteDocument,
  getDocumentById,
  getDocumentFileUrl,
  listDocuments,
  processDocument,
  reviewDocument,
  uploadDocument,
} from './documents.service';

export async function listDocumentsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patientId = typeof req.query.patientId === 'string' ? req.query.patientId : undefined;
    const status = req.query.status as DocumentProcessingStatus | undefined;
    const type = req.query.type as DocumentType | undefined;

    const documents = await listDocuments(req.user!.id, req.user!.role, {
      patientId,
      status,
      type,
    });
    res.status(200).json({
      success: true,
      data: { documents },
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.file) {
      throw new BadRequestError('A PDF, JPG, or PNG file is required under field "file"');
    }

    const document = await uploadDocument({
      file: req.file,
      body: req.body,
      userId: req.user!.id,
      userRole: req.user!.role,
    });

    res.status(201).json({
      success: true,
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function processDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const document = await processDocument(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function getDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const document = await getDocumentById(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function getDocumentFileUrlHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const fileAccess = await getDocumentFileUrl(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: fileAccess,
    });
  } catch (error) {
    next(error);
  }
}

export async function reviewDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const document = await reviewDocument(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(200).json({
      success: true,
      data: { document },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteDocument(req.params.id as string, req.user!.id, req.user!.role);
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
