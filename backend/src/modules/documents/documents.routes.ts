import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { documentUploadMiddleware } from '../../middleware/upload.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  deleteDocumentHandler,
  getDocumentFileUrlHandler,
  getDocumentHandler,
  listDocumentsHandler,
  processDocumentHandler,
  reviewDocumentHandler,
  uploadDocumentHandler,
} from './documents.controller';
import {
  documentIdParamsSchema,
  listDocumentsQuerySchema,
  reviewDocumentSchema,
  uploadDocumentBodySchema,
} from './documents.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listDocumentsQuerySchema }), listDocumentsHandler);
router.post(
  '/upload',
  documentUploadMiddleware.single('file'),
  validate({ body: uploadDocumentBodySchema }),
  uploadDocumentHandler,
);
router.post('/:id/process', validate({ params: documentIdParamsSchema }), processDocumentHandler);
router.get('/:id', validate({ params: documentIdParamsSchema }), getDocumentHandler);
router.get('/:id/file-url', validate({ params: documentIdParamsSchema }), getDocumentFileUrlHandler);
router.patch(
  '/:id/review',
  validate({ params: documentIdParamsSchema, body: reviewDocumentSchema }),
  reviewDocumentHandler,
);
router.delete('/:id', validate({ params: documentIdParamsSchema }), deleteDocumentHandler);

export default router;
