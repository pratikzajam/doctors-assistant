import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnablePgvectorAndInitialSchema1700000000000 implements MigrationInterface {
  name = 'EnablePgvectorAndInitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS vector`);

    // Enums
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "users_role_enum" AS ENUM ('DOCTOR', 'ADMIN');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "clinical_findings_category_enum" AS ENUM ('VITAL_SIGN', 'PHYSICAL_EXAM', 'LAB_NOTE', 'OTHER');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "clinical_findings_severity_enum" AS ENUM ('NORMAL', 'MILD', 'MODERATE', 'SEVERE');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "medical_documents_document_type_enum" AS ENUM ('BLOOD_TEST', 'PRESCRIPTION', 'PDF_REPORT', 'IMAGING', 'OTHER');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "medical_documents_processing_status_enum" AS ENUM ('PENDING', 'PROCESSING', 'NEEDS_REVIEW', 'VERIFIED', 'FAILED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "medical_observations_verification_status_enum" AS ENUM ('UNVERIFIED', 'VERIFIED', 'CORRECTED', 'FLAGGED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "chat_messages_role_enum" AS ENUM ('USER', 'ASSISTANT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    // 1. users
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "full_name" varchar(255) NOT NULL,
        "role" "users_role_enum" NOT NULL DEFAULT 'DOCTOR',
        "specialization" varchar(255),
        "license_number" varchar(100),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_email" UNIQUE ("email")
      )
    `);

    // 2. patients
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "patients" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "patient_code" varchar(50) NOT NULL,
        "doctor_id" uuid NOT NULL,
        "full_name" varchar(255) NOT NULL,
        "date_of_birth" date NOT NULL,
        "gender" varchar(30) NOT NULL,
        "phone" varchar(50) NOT NULL,
        "email" varchar(255),
        "address" text,
        "blood_group" varchar(10),
        "known_allergies" text[] NOT NULL DEFAULT '{}',
        "existing_conditions" text[] NOT NULL DEFAULT '{}',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_patients" PRIMARY KEY ("id"),
        CONSTRAINT "uq_patients_patient_code" UNIQUE ("patient_code"),
        CONSTRAINT "fk_patients_doctor" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_patients_doctor_id" ON "patients" ("doctor_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_patients_doctor_fullname" ON "patients" ("doctor_id", "full_name")`);

    // 3. consultations
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "consultations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "patient_id" uuid NOT NULL,
        "doctor_id" uuid NOT NULL,
        "consultation_date" timestamptz NOT NULL,
        "chief_complaint" text NOT NULL,
        "symptoms" text[] NOT NULL DEFAULT '{}',
        "doctors_notes" text,
        "diagnoses" text[] NOT NULL DEFAULT '{}',
        "prescribed_medications" jsonb NOT NULL DEFAULT '[]',
        "follow_up_date" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_consultations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_consultations_patient" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_consultations_doctor" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_consultations_patient_date" ON "consultations" ("patient_id", "consultation_date" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_consultations_doctor_followup" ON "consultations" ("doctor_id", "follow_up_date")`);

    // 4. clinical_findings
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "clinical_findings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "consultation_id" uuid NOT NULL,
        "patient_id" uuid NOT NULL,
        "category" "clinical_findings_category_enum" NOT NULL DEFAULT 'PHYSICAL_EXAM',
        "title" varchar(255) NOT NULL,
        "description" text NOT NULL,
        "severity" "clinical_findings_severity_enum",
        "recorded_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_clinical_findings" PRIMARY KEY ("id"),
        CONSTRAINT "fk_clinical_findings_consultation" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_clinical_findings_patient" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_clinical_findings_consultation" ON "clinical_findings" ("consultation_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_clinical_findings_patient_date" ON "clinical_findings" ("patient_id", "recorded_at" DESC)`);

    // 5. medical_documents
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medical_documents" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "patient_id" uuid NOT NULL,
        "consultation_id" uuid,
        "uploaded_by_id" uuid NOT NULL,
        "title" varchar(255) NOT NULL,
        "document_type" "medical_documents_document_type_enum" NOT NULL DEFAULT 'OTHER',
        "original_file_name" varchar(255) NOT NULL,
        "mime_type" varchar(120) NOT NULL,
        "file_size_bytes" integer NOT NULL,
        "storage_path" text NOT NULL,
        "processing_status" "medical_documents_processing_status_enum" NOT NULL DEFAULT 'PENDING',
        "processing_error" text,
        "report_date" date,
        "raw_extracted_text" text,
        "structured_extraction" jsonb,
        "uncertainty_flags" jsonb,
        "reviewed_at" timestamptz,
        "reviewed_by_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_medical_documents" PRIMARY KEY ("id"),
        CONSTRAINT "fk_medical_documents_patient" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_medical_documents_consultation" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_medical_documents_uploaded_by" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_medical_documents_reviewed_by" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_documents_patient_created" ON "medical_documents" ("patient_id", "created_at" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_documents_status" ON "medical_documents" ("processing_status")`);

    // 6. medical_observations
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medical_observations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "patient_id" uuid NOT NULL,
        "consultation_id" uuid,
        "document_id" uuid,
        "test_name" varchar(255) NOT NULL,
        "normalized_key" varchar(120) NOT NULL,
        "numeric_value" double precision,
        "value_text" varchar(255),
        "unit" varchar(60),
        "reference_range_min" double precision,
        "reference_range_max" double precision,
        "reference_range_text" varchar(120),
        "is_abnormal" boolean,
        "test_date" timestamptz NOT NULL,
        "extraction_confidence" double precision,
        "uncertainty_reason" text,
        "verification_status" "medical_observations_verification_status_enum" NOT NULL DEFAULT 'UNVERIFIED',
        "verified_by_id" uuid,
        "verified_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_medical_observations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_medical_observations_patient" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_medical_observations_consultation" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_medical_observations_document" FOREIGN KEY ("document_id") REFERENCES "medical_documents"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_medical_observations_verified_by" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_observations_patient_key_date" ON "medical_observations" ("patient_id", "normalized_key", "test_date" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_observations_document" ON "medical_observations" ("document_id")`);

    // 7. document_chunks (pgvector)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "document_chunks" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "document_id" uuid NOT NULL,
        "patient_id" uuid NOT NULL,
        "chunk_index" integer NOT NULL,
        "content" text NOT NULL,
        "metadata" jsonb NOT NULL DEFAULT '{}',
        "embedding" vector(768),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_document_chunks" PRIMARY KEY ("id"),
        CONSTRAINT "fk_document_chunks_document" FOREIGN KEY ("document_id") REFERENCES "medical_documents"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_document_chunks_patient" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_document_chunks_patient_id" ON "document_chunks" ("patient_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_document_chunks_document_id" ON "document_chunks" ("document_id")`);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_document_chunks_embedding"
      ON "document_chunks" USING hnsw ("embedding" vector_cosine_ops)
    `);

    // 8. chat_conversations
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_conversations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "patient_id" uuid NOT NULL,
        "doctor_id" uuid NOT NULL,
        "title" varchar(255) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_chat_conversations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_chat_conversations_patient" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_chat_conversations_doctor" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_chat_conversations_patient_doctor" ON "chat_conversations" ("patient_id", "doctor_id", "updated_at" DESC)`);

    // 9. chat_messages
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_messages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "conversation_id" uuid NOT NULL,
        "role" "chat_messages_role_enum" NOT NULL,
        "content" text NOT NULL,
        "structured_payload" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_chat_messages" PRIMARY KEY ("id"),
        CONSTRAINT "fk_chat_messages_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_chat_messages_conversation_created" ON "chat_messages" ("conversation_id", "created_at" ASC)`);

    // Covering FK indexes
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_chat_conversations_doctor_id" ON "chat_conversations" ("doctor_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_documents_consultation_id" ON "medical_documents" ("consultation_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_documents_reviewed_by_id" ON "medical_documents" ("reviewed_by_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_documents_uploaded_by_id" ON "medical_documents" ("uploaded_by_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_observations_consultation_id" ON "medical_observations" ("consultation_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_medical_observations_verified_by_id" ON "medical_observations" ("verified_by_id")`);

    // Enable RLS (deny-by-default for public Data API roles)
    await queryRunner.query(`ALTER TABLE "users" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "patients" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "consultations" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "clinical_findings" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "medical_documents" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "medical_observations" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "document_chunks" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "chat_conversations" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "chat_messages" ENABLE ROW LEVEL SECURITY`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "chat_messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "chat_conversations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "document_chunks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medical_observations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medical_documents"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "clinical_findings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "consultations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "patients"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);

    await queryRunner.query(`DROP TYPE IF EXISTS "chat_messages_role_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "medical_observations_verification_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "medical_documents_processing_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "medical_documents_document_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "clinical_findings_severity_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "clinical_findings_category_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "users_role_enum"`);
  }
}
