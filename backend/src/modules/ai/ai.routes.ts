import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createConversationHandler,
  deleteConversationHandler,
  getConversationHandler,
  listConversationsHandler,
  reindexDocumentHandler,
  sendMessageHandler,
  vectorSearchHandler,
} from './ai.controller';
import {
  conversationIdParamsSchema,
  createConversationSchema,
  listConversationsQuerySchema,
  reindexDocumentParamsSchema,
  sendMessageSchema,
  vectorSearchSchema,
} from './ai.schema';

const router = Router();

router.use(authenticate);

router.post('/search', validate({ body: vectorSearchSchema }), vectorSearchHandler);
router.post(
  '/reindex/:documentId',
  validate({ params: reindexDocumentParamsSchema }),
  reindexDocumentHandler,
);

router.get(
  '/conversations',
  validate({ query: listConversationsQuerySchema }),
  listConversationsHandler,
);
router.post(
  '/conversations',
  validate({ body: createConversationSchema }),
  createConversationHandler,
);
router.get(
  '/conversations/:id',
  validate({ params: conversationIdParamsSchema }),
  getConversationHandler,
);
router.post(
  '/conversations/:id/messages',
  validate({ params: conversationIdParamsSchema, body: sendMessageSchema }),
  sendMessageHandler,
);
router.delete(
  '/conversations/:id',
  validate({ params: conversationIdParamsSchema }),
  deleteConversationHandler,
);

export default router;
