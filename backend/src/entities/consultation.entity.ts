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
import { Patient } from './patient.entity';
import { User } from './user.entity';
import { ClinicalFinding } from './clinical-finding.entity';
import { MedicalDocument } from './medical-document.entity';
import { MedicalObservation } from './medical-observation.entity';

export interface PrescribedMedication {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  notes?: string;
}

@Entity('consultations')
@Index('idx_consultations_patient_date', ['patientId', 'consultationDate'])
@Index('idx_consultations_doctor_followup', ['doctorId', 'followUpDate'])
export class Consultation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'patient_id', type: 'uuid' })
  patientId: string;

  @ManyToOne(() => Patient, (patient) => patient.consultations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'patient_id' })
  patient: Patient;

  @Column({ name: 'doctor_id', type: 'uuid' })
  doctorId: string;

  @ManyToOne(() => User, (user) => user.consultations, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'doctor_id' })
  doctor: User;

  @Column({ name: 'consultation_date', type: 'timestamptz' })
  consultationDate: Date;

  @Column({ name: 'chief_complaint', type: 'text' })
  chiefComplaint: string;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  symptoms: string[];

  @Column({ name: 'doctors_notes', type: 'text', nullable: true })
  doctorsNotes: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  diagnoses: string[];

  @Column({ name: 'prescribed_medications', type: 'jsonb', default: () => "'[]'" })
  prescribedMedications: PrescribedMedication[];

  @Column({ name: 'follow_up_date', type: 'timestamptz', nullable: true })
  followUpDate: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => ClinicalFinding, (finding) => finding.consultation)
  clinicalFindings: ClinicalFinding[];

  @OneToMany(() => MedicalDocument, (doc) => doc.consultation)
  documents: MedicalDocument[];

  @OneToMany(() => MedicalObservation, (obs) => obs.consultation)
  observations: MedicalObservation[];
}
