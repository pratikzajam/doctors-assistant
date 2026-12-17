import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createObservationHandler,
  deleteObservationHandler,
  getPatientTrendsHandler,
  listObservationsHandler,
  updateObservationHandler,
} from './observations.controller';
import {
  createObservationSchema,
  listObservationsQuerySchema,
  observationIdParamsSchema,
  patientTrendsParamsSchema,
  trendsQuerySchema,
  updateObservationSchema,
} from './observations.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listObservationsQuerySchema }), listObservationsHandler);
router.post('/', validate({ body: createObservationSchema }), createObservationHandler);
router.get(
  '/patient/:patientId/trends',
  validate({ params: patientTrendsParamsSchema, query: trendsQuerySchema }),
  getPatientTrendsHandler,
);
router.patch(
  '/:id',
  validate({ params: observationIdParamsSchema, body: updateObservationSchema }),
  updateObservationHandler,
);
router.delete('/:id', validate({ params: observationIdParamsSchema }), deleteObservationHandler);

export default router;
