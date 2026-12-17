import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import {
  addClinicalFinding,
  createConsultation,
  deleteClinicalFinding,
  deleteConsultation,
  getConsultationById,
  listConsultations,
  updateClinicalFinding,
  updateConsultation,
} from './consultations.service';

export async function listConsultationsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patientId = typeof req.query.patientId === 'string' ? req.query.patientId : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const consultations = await listConsultations(req.user!.id, req.user!.role, { patientId, q });
    res.status(200).json({
      success: true,
      data: { consultations },
    });
  } catch (error) {
    next(error);
  }
}

export async function createConsultationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const consultation = await createConsultation(req.user!.id, req.user!.role, req.body);
    res.status(201).json({
      success: true,
      data: { consultation },
    });
  } catch (error) {
    next(error);
  }
}

export async function getConsultationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const consultation = await getConsultationById(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: { consultation },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateConsultationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const consultation = await updateConsultation(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(200).json({
      success: true,
      data: { consultation },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteConsultationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteConsultation(req.params.id as string, req.user!.id, req.user!.role);
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function addClinicalFindingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const finding = await addClinicalFinding(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(201).json({
      success: true,
      data: { finding },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateClinicalFindingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const finding = await updateClinicalFinding(
      req.params.id as string,
      req.params.findingId as string,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(200).json({
      success: true,
      data: { finding },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteClinicalFindingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteClinicalFinding(
      req.params.id as string,
      req.params.findingId as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
