import { apiClient } from './client';
import { ApiSuccessResponse, ChatConversation, ChatMessage } from '../types';

export interface SendMessageResponse {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  conversationTitle: string;
  retrievalMeta: {
    consultationsCount: number;
    observationsCount: number;
    matchedChunksCount: number;
  };
}

export const aiApi = {
  async listConversations(patientId?: string): Promise<ChatConversation[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ conversations: ChatConversation[] }>>(
      '/ai/conversations',
      { params: patientId ? { patientId } : undefined },
    );
    return res.data.data.conversations;
  },

  async createConversation(patientId: string, title?: string): Promise<ChatConversation> {
    const res = await apiClient.post<ApiSuccessResponse<{ conversation: ChatConversation }>>(
      '/ai/conversations',
      { patientId, title },
    );
    return res.data.data.conversation;
  },

  async getConversation(conversationId: string): Promise<ChatConversation> {
    const res = await apiClient.get<ApiSuccessResponse<{ conversation: ChatConversation }>>(
      `/ai/conversations/${conversationId}`,
    );
    return res.data.data.conversation;
  },

  async sendMessage(conversationId: string, content: string): Promise<SendMessageResponse> {
    const res = await apiClient.post<ApiSuccessResponse<SendMessageResponse>>(
      `/ai/conversations/${conversationId}/messages`,
      { content },
    );
    return res.data.data;
  },

  async deleteConversation(conversationId: string): Promise<void> {
    await apiClient.delete(`/ai/conversations/${conversationId}`);
  },
};
