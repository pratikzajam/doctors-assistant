import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import {
  createConversation,
  deleteConversation,
  getConversationById,
  listConversations,
  reindexDocumentVectors,
  searchPatientVectors,
  sendMessageToConversation,
} from './ai.service';

export async function vectorSearchHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const matches = await searchPatientVectors(req.user!.id, req.user!.role, req.body);
    res.status(200).json({
      success: true,
      data: { matches },
    });
  } catch (error) {
    next(error);
  }
}

export async function reindexDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await reindexDocumentVectors(
      req.params.documentId as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function listConversationsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patientId = typeof req.query.patientId === 'string' ? req.query.patientId : undefined;
    const conversations = await listConversations(req.user!.id, req.user!.role, patientId);
    res.status(200).json({
      success: true,
      data: { conversations },
    });
  } catch (error) {
    next(error);
  }
}

export async function createConversationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const conversation = await createConversation(req.user!.id, req.user!.role, req.body);
    res.status(201).json({
      success: true,
      data: { conversation },
    });
  } catch (error) {
    next(error);
  }
}

export async function getConversationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const conversation = await getConversationById(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: { conversation },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteConversationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteConversation(req.params.id as string, req.user!.id, req.user!.role);
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function sendMessageHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await sendMessageToConversation(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body.content,
    );
    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
