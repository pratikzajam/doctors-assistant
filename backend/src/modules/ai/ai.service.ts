import { AppDataSource } from '../../config/data-source';
import { ChatConversation } from '../../entities/chat-conversation.entity';
import { ChatMessage } from '../../entities/chat-message.entity';
import { MedicalDocument } from '../../entities/medical-document.entity';
import { ChatMessageRole, UserRole } from '../../entities/enums';
import { generateClinicalAssistantReply } from '../../services/gemini.service';
import { retrievePatientClinicalContext } from '../../services/rag.service';
import { indexDocumentChunks, searchPatientDocumentChunks } from '../../services/vector.service';
import { ForbiddenError, NotFoundError } from '../../utils/errors';
import { verifyPatientAccess } from '../../utils/ownership';
import { CreateConversationInput, VectorSearchInput } from './ai.schema';

async function verifyConversationAccess(
  conversationId: string,
  userId: string,
  userRole: UserRole,
): Promise<ChatConversation> {
  const convRepo = AppDataSource.getRepository(ChatConversation);
  const conv = await convRepo.findOne({
    where: { id: conversationId },
    relations: { patient: true },
  });

  if (!conv) {
    throw new NotFoundError('Conversation not found');
  }

  if (userRole !== UserRole.ADMIN && (conv.doctorId !== userId || conv.patient.doctorId !== userId)) {
    throw new ForbiddenError('You do not have access to this conversation');
  }

  return conv;
}

export async function searchPatientVectors(
  userId: string,
  userRole: UserRole,
  input: VectorSearchInput,
) {
  return searchPatientDocumentChunks({
    patientId: input.patientId,
    userId,
    userRole,
    query: input.query,
    topK: input.topK,
  });
}

export async function reindexDocumentVectors(
  documentId: string,
  userId: string,
  userRole: UserRole,
) {
  const docRepo = AppDataSource.getRepository(MedicalDocument);
  const doc = await docRepo.findOne({
    where: { id: documentId },
    relations: { patient: true },
  });

  if (!doc) {
    throw new NotFoundError('Medical document not found');
  }

  if (userRole !== UserRole.ADMIN && doc.patient.doctorId !== userId) {
    throw new ForbiddenError('You do not have access to this medical document');
  }

  const chunksIndexed = await indexDocumentChunks(doc);
  return {
    documentId: doc.id,
    chunksIndexed,
  };
}

export async function listConversations(
  userId: string,
  userRole: UserRole,
  patientId?: string,
) {
  if (patientId) {
    await verifyPatientAccess(patientId, userId, userRole);
  }

  const convRepo = AppDataSource.getRepository(ChatConversation);
  const qb = convRepo
    .createQueryBuilder('conv')
    .leftJoinAndSelect('conv.patient', 'patient');

  if (userRole !== UserRole.ADMIN) {
    qb.where('conv.doctor_id = :userId AND patient.doctor_id = :userId', { userId });
  }

  if (patientId) {
    qb.andWhere('conv.patient_id = :patientId', { patientId });
  }

  qb.orderBy('conv.updatedAt', 'DESC');

  const items = await qb.getMany();
  return items.map((c) => ({
    ...c,
    patient: c.patient
      ? {
          id: c.patient.id,
          patientCode: c.patient.patientCode,
          fullName: c.patient.fullName,
        }
      : undefined,
  }));
}

export async function createConversation(
  userId: string,
  userRole: UserRole,
  input: CreateConversationInput,
) {
  const patient = await verifyPatientAccess(input.patientId, userId, userRole);
  const convRepo = AppDataSource.getRepository(ChatConversation);

  const conv = convRepo.create({
    patientId: patient.id,
    doctorId: userId,
    title: input.title || `Clinical Chat — ${patient.fullName}`,
  });

  const saved = await convRepo.save(conv);
  return {
    ...saved,
    patient: {
      id: patient.id,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
    },
    messages: [],
  };
}

export async function getConversationById(
  conversationId: string,
  userId: string,
  userRole: UserRole,
) {
  const conv = await verifyConversationAccess(conversationId, userId, userRole);
  const msgRepo = AppDataSource.getRepository(ChatMessage);

  const messages = await msgRepo.find({
    where: { conversationId: conv.id },
    order: { createdAt: 'ASC' },
  });

  return {
    ...conv,
    patient: conv.patient
      ? {
          id: conv.patient.id,
          patientCode: conv.patient.patientCode,
          fullName: conv.patient.fullName,
        }
      : undefined,
    messages,
  };
}

export async function deleteConversation(
  conversationId: string,
  userId: string,
  userRole: UserRole,
) {
  const conv = await verifyConversationAccess(conversationId, userId, userRole);
  await AppDataSource.getRepository(ChatConversation).remove(conv);
}

export async function sendMessageToConversation(
  conversationId: string,
  userId: string,
  userRole: UserRole,
  content: string,
) {
  const conv = await verifyConversationAccess(conversationId, userId, userRole);
  const convRepo = AppDataSource.getRepository(ChatConversation);
  const msgRepo = AppDataSource.getRepository(ChatMessage);

  const priorMessages = await msgRepo.find({
    where: { conversationId: conv.id },
    order: { createdAt: 'ASC' },
  });

  const userMessage = await msgRepo.save(
    msgRepo.create({
      conversationId: conv.id,
      role: ChatMessageRole.USER,
      content,
      structuredPayload: null,
    }),
  );

  // Strict patient-scoped hybrid RAG retrieval (PostgreSQL + pgvector)
  const ragBundle = await retrievePatientClinicalContext({
    patientId: conv.patientId,
    userId,
    userRole,
    query: content,
    topKChunks: 8,
  });

  const recentHistory = priorMessages.slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const aiReply = await generateClinicalAssistantReply({
    patientName: ragBundle.patient.fullName,
    patientCode: ragBundle.patient.patientCode,
    formattedContext: ragBundle.formattedContext,
    conversationHistory: recentHistory,
    question: content,
  });

  const assistantMessage = await msgRepo.save(
    msgRepo.create({
      conversationId: conv.id,
      role: ChatMessageRole.ASSISTANT,
      content: aiReply.answerSummary,
      structuredPayload: aiReply.structuredPayload,
    }),
  );

  // Update title from first question if still generic
  if (
    priorMessages.length === 0 &&
    (conv.title.startsWith('Clinical Chat —') || conv.title === 'New Clinical Chat')
  ) {
    conv.title = content.length > 60 ? `${content.slice(0, 57)}...` : content;
  } else {
    conv.updatedAt = new Date();
  }
  await convRepo.save(conv);

  return {
    userMessage,
    assistantMessage,
    conversationTitle: conv.title,
    retrievalMeta: {
      consultationsCount: ragBundle.consultations.length,
      observationsCount: ragBundle.observations.length,
      matchedChunksCount: ragBundle.matchedChunks.length,
    },
  };
}
