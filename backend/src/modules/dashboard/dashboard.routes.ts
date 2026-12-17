import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { getDashboardSummaryHandler } from './dashboard.controller';

const router = Router();

router.use(authenticate);
router.get('/summary', getDashboardSummaryHandler);

export default router;
