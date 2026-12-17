import 'reflect-metadata';
import path from 'path';
import { DataSource } from 'typeorm';
import { env } from './env';
import { User } from '../entities/user.entity';
import { Patient } from '../entities/patient.entity';
import { Consultation } from '../entities/consultation.entity';
import { ClinicalFinding } from '../entities/clinical-finding.entity';
import { MedicalDocument } from '../entities/medical-document.entity';
import { MedicalObservation } from '../entities/medical-observation.entity';
import { DocumentChunk } from '../entities/document-chunk.entity';
import { ChatConversation } from '../entities/chat-conversation.entity';
import { ChatMessage } from '../entities/chat-message.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,
  ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
  synchronize: false,
  logging: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  entities: [
    User,
    Patient,
    Consultation,
    ClinicalFinding,
    MedicalDocument,
    MedicalObservation,
    DocumentChunk,
    ChatConversation,
    ChatMessage,
  ],
  migrations: [path.join(__dirname, '..', 'migrations', '*.{ts,js}')],
});
