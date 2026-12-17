export type UserRole = 'DOCTOR' | 'ADMIN';

export type FindingCategory = 'VITAL_SIGN' | 'PHYSICAL_EXAM' | 'LAB_NOTE' | 'OTHER';
export type FindingSeverity = 'NORMAL' | 'MILD' | 'MODERATE' | 'SEVERE';
export type DocumentType = 'BLOOD_TEST' | 'PRESCRIPTION' | 'PDF_REPORT' | 'IMAGING' | 'OTHER';
export type DocumentProcessingStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'NEEDS_REVIEW'
  | 'VERIFIED'
  | 'FAILED';
export type ObservationVerificationStatus =
  | 'UNVERIFIED'
  | 'VERIFIED'
  | 'CORRECTED'
  | 'FLAGGED';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  specialization: string | null;
  licenseNumber: string | null;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Patient {
  id: string;
  patientCode: string;
  doctorId: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email: string | null;
  address: string | null;
  bloodGroup: string | null;
  knownAllergies: string[];
  existingConditions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PrescribedMedication {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  notes?: string;
}

export interface ClinicalFinding {
  id: string;
  consultationId: string;
  patientId: string;
  category: FindingCategory;
  title: string;
  description: string;
  severity: FindingSeverity | null;
  recordedAt: string;
  createdAt: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  doctorId: string;
  consultationDate: string;
  chiefComplaint: string;
  symptoms: string[];
  doctorsNotes: string | null;
  diagnoses: string[];
  prescribedMedications: PrescribedMedication[];
  followUpDate: string | null;
  createdAt: string;
  updatedAt: string;
  clinicalFindings?: ClinicalFinding[];
  doctor?: {
    id: string;
    fullName: string;
    specialization: string | null;
  };
  patient?: {
    id: string;
    patientCode: string;
    fullName: string;
  };
}

export interface TimelineEvent {
  id: string;
  eventType: 'CONSULTATION' | 'DOCUMENT' | 'OBSERVATION';
  date: string;
  title: string;
  summary: string;
  metadata: Record<string, unknown>;
}

export interface UncertaintyFlag {
  field: string;
  reason: string;
  originalSnippet?: string;
}

export interface ExtractedObservationItem {
  testName: string;
  numericValue?: number | null;
  valueText?: string | null;
  unit?: string | null;
  referenceRangeMin?: number | null;
  referenceRangeMax?: number | null;
  referenceRangeText?: string | null;
  testDate?: string | null;
  confidence?: number | null;
  uncertain?: boolean;
  uncertaintyReason?: string | null;
}

export interface ExtractedMedicationItem {
  name: string;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  uncertain?: boolean;
  uncertaintyReason?: string | null;
}

export interface StructuredDocumentExtraction {
  documentSummary?: string;
  observations?: ExtractedObservationItem[];
  medications?: ExtractedMedicationItem[];
  diagnosesOrImpressions?: string[];
}

export interface MedicalDocument {
  id: string;
  patientId: string;
  consultationId: string | null;
  uploadedById: string;
  title: string;
  documentType: DocumentType;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storagePath: string;
  processingStatus: DocumentProcessingStatus;
  processingError: string | null;
  reportDate: string | null;
  rawExtractedText: string | null;
  structuredExtraction: StructuredDocumentExtraction | null;
  uncertaintyFlags: UncertaintyFlag[] | null;
  reviewedAt: string | null;
  reviewedById: string | null;
  createdAt: string;
  updatedAt: string;
  patient?: {
    id: string;
    patientCode: string;
    fullName: string;
  };
  consultation?: {
    id: string;
    consultationDate: string;
    chiefComplaint: string;
  } | null;
}

export interface MedicalObservation {
  id: string;
  patientId: string;
  consultationId: string | null;
  documentId: string | null;
  testName: string;
  normalizedKey: string;
  numericValue: number | null;
  valueText: string | null;
  unit: string | null;
  referenceRangeMin: number | null;
  referenceRangeMax: number | null;
  referenceRangeText: string | null;
  isAbnormal: boolean | null;
  testDate: string;
  extractionConfidence: number | null;
  uncertaintyReason: string | null;
  verificationStatus: ObservationVerificationStatus;
  verifiedById: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  document?: {
    id: string;
    title: string;
    documentType: DocumentType;
  } | null;
}

export interface ObservationTrendPoint {
  id: string;
  testDate: string;
  numericValue: number | null;
  valueText: string | null;
  unit: string | null;
  referenceRangeText: string | null;
  isAbnormal: boolean | null;
  verificationStatus: ObservationVerificationStatus;
  documentId: string | null;
  documentTitle: string | null;
}

export interface ObservationTrendSeries {
  normalizedKey: string;
  displayName: string;
  unit: string | null;
  latestValue: number | null;
  latestValueText: string | null;
  latestDate: string;
  previousValue: number | null;
  delta: number | null;
  isLatestAbnormal: boolean | null;
  points: ObservationTrendPoint[];
}

export interface PatientHistoryResponse {
  patient: Patient;
  consultations: Consultation[];
  documents: MedicalDocument[];
  observations: MedicalObservation[];
  timeline: TimelineEvent[];
}

export interface ClinicalRecordedFact {
  statement: string;
  sourceType: 'DOCUMENT' | 'CONSULTATION' | 'OBSERVATION' | 'PATIENT_PROFILE';
  sourceName: string;
  sourceDate?: string;
  sourceId?: string;
}

export interface ClinicalAiObservation {
  observation: string;
  category: 'ABNORMAL_VALUE' | 'TREND' | 'RELATIONSHIP' | 'INCONSISTENCY' | 'SUMMARY';
  supportingSources: string[];
}

export interface ClinicalChatPayload {
  recordedFacts?: ClinicalRecordedFact[];
  aiObservations?: ClinicalAiObservation[];
  suggestedInvestigations?: string[];
  uncertainties?: string[];
  clinicalDisclaimer?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  structuredPayload: ClinicalChatPayload | null;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  patientId: string;
  doctorId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  patient?: {
    id: string;
    patientCode: string;
    fullName: string;
  };
  messages?: ChatMessage[];
}

export interface DashboardSummary {
  stats: {
    totalPatients: number;
    totalConsultations: number;
    totalDocuments: number;
    documentsNeedingReview: number;
    abnormalObservationsCount: number;
    upcomingFollowUpsCount: number;
  };
  recentConsultations: Array<{
    id: string;
    patientId: string;
    consultationDate: string;
    chiefComplaint: string;
    diagnoses: string[];
    followUpDate: string | null;
    patient?: {
      id: string;
      patientCode: string;
      fullName: string;
    };
  }>;
  recentDocuments: Array<{
    id: string;
    patientId: string;
    title: string;
    documentType: DocumentType;
    processingStatus: DocumentProcessingStatus;
    uncertaintyCount: number;
    reportDate: string | null;
    createdAt: string;
    patient?: {
      id: string;
      patientCode: string;
      fullName: string;
    };
  }>;
  upcomingFollowUps: Array<{
    id: string;
    patientId: string;
    consultationDate: string;
    followUpDate: string | null;
    chiefComplaint: string;
    patient?: {
      id: string;
      patientCode: string;
      fullName: string;
    };
  }>;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
