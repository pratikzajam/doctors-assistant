import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from './user.entity';
import { Consultation } from './consultation.entity';
import { ClinicalFinding } from './clinical-finding.entity';
import { MedicalDocument } from './medical-document.entity';
import { MedicalObservation } from './medical-observation.entity';
import { DocumentChunk } from './document-chunk.entity';
import { ChatConversation } from './chat-conversation.entity';

@Entity('patients')
@Index('idx_patients_doctor_id', ['doctorId'])
@Index('idx_patients_doctor_fullname', ['doctorId', 'fullName'])
export class Patient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'patient_code', type: 'varchar', length: 50, unique: true })
  patientCode: string;

  @Column({ name: 'doctor_id', type: 'uuid' })
  doctorId: string;

  @ManyToOne(() => User, (user) => user.patients, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'doctor_id' })
  doctor: User;

  @Column({ name: 'full_name', type: 'varchar', length: 255 })
  fullName: string;

  @Column({ name: 'date_of_birth', type: 'date' })
  dateOfBirth: string;

  @Column({ type: 'varchar', length: 30 })
  gender: string;

  @Column({ type: 'varchar', length: 50 })
  phone: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ name: 'blood_group', type: 'varchar', length: 10, nullable: true })
  bloodGroup: string | null;

  @Column({ name: 'known_allergies', type: 'text', array: true, default: () => "'{}'" })
  knownAllergies: string[];

  @Column({ name: 'existing_conditions', type: 'text', array: true, default: () => "'{}'" })
  existingConditions: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => Consultation, (consultation) => consultation.patient)
  consultations: Consultation[];

  @OneToMany(() => ClinicalFinding, (finding) => finding.patient)
  clinicalFindings: ClinicalFinding[];

  @OneToMany(() => MedicalDocument, (doc) => doc.patient)
  documents: MedicalDocument[];

  @OneToMany(() => MedicalObservation, (obs) => obs.patient)
  observations: MedicalObservation[];

  @OneToMany(() => DocumentChunk, (chunk) => chunk.patient)
  documentChunks: DocumentChunk[];

  @OneToMany(() => ChatConversation, (conv) => conv.patient)
  conversations: ChatConversation[];
}
