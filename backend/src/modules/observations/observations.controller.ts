import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import { ObservationVerificationStatus } from '../../entities/enums';
import {
  createObservation,
  deleteObservation,
  getPatientObservationTrends,
  listObservations,
  updateObservation,
} from './observations.service';

export async function listObservationsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const patientId = typeof req.query.patientId === 'string' ? req.query.patientId : undefined;
    const testKey = typeof req.query.testKey === 'string' ? req.query.testKey : undefined;
    const abnormalOnly = req.query.abnormalOnly === 'true';
    const status = req.query.status as ObservationVerificationStatus | undefined;

    const observations = await listObservations(req.user!.id, req.user!.role, {
      patientId,
      testKey,
      abnormalOnly,
      status,
    });

    res.status(200).json({
      success: true,
      data: { observations },
    });
  } catch (error) {
    next(error);
  }
}

export async function createObservationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const observation = await createObservation(req.user!.id, req.user!.role, req.body);
    res.status(201).json({
      success: true,
      data: { observation },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateObservationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const observation = await updateObservation(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(200).json({
      success: true,
      data: { observation },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteObservationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteObservation(req.params.id as string, req.user!.id, req.user!.role);
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function getPatientTrendsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const testKey = typeof req.query.testKey === 'string' ? req.query.testKey : undefined;
    const trends = await getPatientObservationTrends(
      req.params.patientId as string,
      req.user!.id,
      req.user!.role,
      testKey,
    );
    res.status(200).json({
      success: true,
      data: { trends },
    });
  } catch (error) {
    next(error);
  }
}
