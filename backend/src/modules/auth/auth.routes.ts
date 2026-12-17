import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { loginHandler, meHandler, registerHandler, updateMeHandler } from './auth.controller';
import { loginSchema, registerSchema, updateProfileSchema } from './auth.schema';

const router = Router();

router.post('/register', validate({ body: registerSchema }), registerHandler);
router.post('/login', validate({ body: loginSchema }), loginHandler);
router.get('/me', authenticate, meHandler);
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), updateMeHandler);

export default router;
