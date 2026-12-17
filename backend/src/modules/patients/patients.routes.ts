import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createPatientHandler,
  getPatientHandler,
  getPatientHistoryHandler,
  listPatientsHandler,
  updatePatientHandler,
} from './patients.controller';
import {
  createPatientSchema,
  listPatientsQuerySchema,
  patientIdParamsSchema,
  updatePatientSchema,
} from './patients.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listPatientsQuerySchema }), listPatientsHandler);
router.post('/', validate({ body: createPatientSchema }), createPatientHandler);
router.get('/:id', validate({ params: patientIdParamsSchema }), getPatientHandler);
router.patch(
  '/:id',
  validate({ params: patientIdParamsSchema, body: updatePatientSchema }),
  updatePatientHandler,
);
router.get('/:id/history', validate({ params: patientIdParamsSchema }), getPatientHistoryHandler);

export default router;
