import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Patient } from './patient.entity';
import { Consultation } from './consultation.entity';
import { MedicalDocument } from './medical-document.entity';
import { User } from './user.entity';
import { ObservationVerificationStatus } from './enums';

@Entity('medical_observations')
@Index('idx_medical_observations_patient_key_date', ['patientId', 'normalizedKey', 'testDate'])
@Index('idx_medical_observations_document', ['documentId'])
export class MedicalObservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'patient_id', type: 'uuid' })
  patientId: string;

  @ManyToOne(() => Patient, (patient) => patient.observations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'patient_id' })
  patient: Patient;

  @Column({ name: 'consultation_id', type: 'uuid', nullable: true })
  consultationId: string | null;

  @ManyToOne(() => Consultation, (consultation) => consultation.observations, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'consultation_id' })
  consultation: Consultation | null;

  @Column({ name: 'document_id', type: 'uuid', nullable: true })
  documentId: string | null;

  @ManyToOne(() => MedicalDocument, (doc) => doc.observations, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'document_id' })
  document: MedicalDocument | null;

  @Column({ name: 'test_name', type: 'varchar', length: 255 })
  testName: string;

  @Column({ name: 'normalized_key', type: 'varchar', length: 120 })
  normalizedKey: string;

  @Column({ name: 'numeric_value', type: 'double precision', nullable: true })
  numericValue: number | null;

  @Column({ name: 'value_text', type: 'varchar', length: 255, nullable: true })
  valueText: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  unit: string | null;

  @Column({ name: 'reference_range_min', type: 'double precision', nullable: true })
  referenceRangeMin: number | null;

  @Column({ name: 'reference_range_max', type: 'double precision', nullable: true })
  referenceRangeMax: number | null;

  @Column({ name: 'reference_range_text', type: 'varchar', length: 120, nullable: true })
  referenceRangeText: string | null;

  @Column({ name: 'is_abnormal', type: 'boolean', nullable: true })
  isAbnormal: boolean | null;

  @Column({ name: 'test_date', type: 'timestamptz' })
  testDate: Date;

  @Column({ name: 'extraction_confidence', type: 'double precision', nullable: true })
  extractionConfidence: number | null;

  @Column({ name: 'uncertainty_reason', type: 'text', nullable: true })
  uncertaintyReason: string | null;

  @Column({
    name: 'verification_status',
    type: 'enum',
    enum: ObservationVerificationStatus,
    default: ObservationVerificationStatus.UNVERIFIED,
  })
  verificationStatus: ObservationVerificationStatus;

  @Column({ name: 'verified_by_id', type: 'uuid', nullable: true })
  verifiedById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'verified_by_id' })
  verifiedBy: User | null;

  @Column({ name: 'verified_at', type: 'timestamptz', nullable: true })
  verifiedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
