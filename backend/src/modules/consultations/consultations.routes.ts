import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  addClinicalFindingHandler,
  createConsultationHandler,
  deleteClinicalFindingHandler,
  deleteConsultationHandler,
  getConsultationHandler,
  listConsultationsHandler,
  updateClinicalFindingHandler,
  updateConsultationHandler,
} from './consultations.controller';
import {
  clinicalFindingSchema,
  consultationIdParamsSchema,
  createConsultationSchema,
  findingParamsSchema,
  listConsultationsQuerySchema,
  updateClinicalFindingSchema,
  updateConsultationSchema,
} from './consultations.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listConsultationsQuerySchema }), listConsultationsHandler);
router.post('/', validate({ body: createConsultationSchema }), createConsultationHandler);
router.get('/:id', validate({ params: consultationIdParamsSchema }), getConsultationHandler);
router.patch(
  '/:id',
  validate({ params: consultationIdParamsSchema, body: updateConsultationSchema }),
  updateConsultationHandler,
);
router.delete('/:id', validate({ params: consultationIdParamsSchema }), deleteConsultationHandler);

router.post(
  '/:id/findings',
  validate({ params: consultationIdParamsSchema, body: clinicalFindingSchema }),
  addClinicalFindingHandler,
);
router.patch(
  '/:id/findings/:findingId',
  validate({ params: findingParamsSchema, body: updateClinicalFindingSchema }),
  updateClinicalFindingHandler,
);
router.delete(
  '/:id/findings/:findingId',
  validate({ params: findingParamsSchema }),
  deleteClinicalFindingHandler,
);

export default router;
