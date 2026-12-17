import { z } from 'zod';

export const vectorSearchSchema = z.object({
  patientId: z.string().uuid('Valid patientId is required'),
  query: z.string().trim().min(2, 'Search query is required').max(1000),
  topK: z.number().int().min(1).max(20).optional().default(8),
});

export const reindexDocumentParamsSchema = z.object({
  documentId: z.string().uuid('Invalid document ID'),
});

export const listConversationsQuerySchema = z.object({
  patientId: z.string().uuid('Invalid patientId').optional(),
});

export const createConversationSchema = z.object({
  patientId: z.string().uuid('Valid patientId is required'),
  title: z.string().trim().min(1).max(255).optional(),
});

export const conversationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid conversation ID'),
});

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Question cannot be empty')
    .max(4000, 'Question exceeds 4000 characters'),
});

export type VectorSearchInput = z.infer<typeof vectorSearchSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
