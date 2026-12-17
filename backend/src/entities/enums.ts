export enum UserRole {
  DOCTOR = 'DOCTOR',
  ADMIN = 'ADMIN',
}

export enum FindingCategory {
  VITAL_SIGN = 'VITAL_SIGN',
  PHYSICAL_EXAM = 'PHYSICAL_EXAM',
  LAB_NOTE = 'LAB_NOTE',
  OTHER = 'OTHER',
}

export enum FindingSeverity {
  NORMAL = 'NORMAL',
  MILD = 'MILD',
  MODERATE = 'MODERATE',
  SEVERE = 'SEVERE',
}

export enum DocumentType {
  BLOOD_TEST = 'BLOOD_TEST',
  PRESCRIPTION = 'PRESCRIPTION',
  PDF_REPORT = 'PDF_REPORT',
  IMAGING = 'IMAGING',
  OTHER = 'OTHER',
}

export enum DocumentProcessingStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  NEEDS_REVIEW = 'NEEDS_REVIEW',
  VERIFIED = 'VERIFIED',
  FAILED = 'FAILED',
}

export enum ObservationVerificationStatus {
  UNVERIFIED = 'UNVERIFIED',
  VERIFIED = 'VERIFIED',
  CORRECTED = 'CORRECTED',
  FLAGGED = 'FLAGGED',
}

export enum ChatMessageRole {
  USER = 'USER',
  ASSISTANT = 'ASSISTANT',
}
