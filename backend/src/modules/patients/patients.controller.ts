import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import {
  createPatient,
  deletePatient,
  getPatientById,
  getPatientHistory,
  listPatients,
  updatePatient,
} from './patients.service';

export async function listPatientsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const patients = await listPatients(req.user!.id, req.user!.role, q);
    res.status(200).json({
      success: true,
      data: { patients },
    });
  } catch (error) {
    next(error);
  }
}

export async function createPatientHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patient = await createPatient(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      data: { patient },
    });
  } catch (error) {
    next(error);
  }
}

export async function getPatientHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patient = await getPatientById(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: { patient },
    });
  } catch (error) {
    next(error);
  }
}

export async function updatePatientHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patient = await updatePatient(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(200).json({
      success: true,
      data: { patient },
    });
  } catch (error) {
    next(error);
  }
}

export async function getPatientHistoryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const history = await getPatientHistory(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
}

export async function deletePatientHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deletePatient(req.params.id as string, req.user!.id, req.user!.role);
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
