import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ChatConversation } from './chat-conversation.entity';
import { ChatMessageRole } from './enums';

export interface ClinicalChatPayload {
  recordedFacts?: Array<{
    statement: string;
    sourceType: 'DOCUMENT' | 'CONSULTATION' | 'OBSERVATION' | 'PATIENT_PROFILE';
    sourceName: string;
    sourceDate?: string;
    sourceId?: string;
  }>;
  aiObservations?: Array<{
    observation: string;
    category: 'ABNORMAL_VALUE' | 'TREND' | 'RELATIONSHIP' | 'INCONSISTENCY' | 'SUMMARY';
    supportingSources: string[];
  }>;
  suggestedInvestigations?: string[];
  uncertainties?: string[];
  clinicalDisclaimer?: string;
}

@Entity('chat_messages')
@Index('idx_chat_messages_conversation_created', ['conversationId', 'createdAt'])
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'conversation_id', type: 'uuid' })
  conversationId: string;

  @ManyToOne(() => ChatConversation, (conv) => conv.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation: ChatConversation;

  @Column({ type: 'enum', enum: ChatMessageRole })
  role: ChatMessageRole;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'structured_payload', type: 'jsonb', nullable: true })
  structuredPayload: ClinicalChatPayload | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
