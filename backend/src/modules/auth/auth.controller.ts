import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import {
  getProfileById,
  loginDoctor,
  registerDoctor,
  updateProfile,
} from './auth.service';

export async function registerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await registerDoctor(req.body);
    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await loginDoctor(req.body);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function meHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const profile = await getProfileById(req.user!.id);
    res.status(200).json({
      success: true,
      data: { user: profile },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const profile = await updateProfile(req.user!.id, req.body);
    res.status(200).json({
      success: true,
      data: { user: profile },
    });
  } catch (error) {
    next(error);
  }
}
