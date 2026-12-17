import { apiClient } from './client';
import {
  ApiSuccessResponse,
  ClinicalFinding,
  Consultation,
  FindingCategory,
  FindingSeverity,
  PrescribedMedication,
} from '../types';

export interface CreateClinicalFindingPayload {
  category: FindingCategory;
  title: string;
  description: string;
  severity?: FindingSeverity | null;
  recordedAt?: string;
}

export interface CreateConsultationPayload {
  patientId: string;
  consultationDate: string;
  chiefComplaint: string;
  symptoms?: string[];
  doctorsNotes?: string;
  diagnoses?: string[];
  prescribedMedications?: PrescribedMedication[];
  followUpDate?: string | null;
  clinicalFindings?: CreateClinicalFindingPayload[];
}

export type UpdateConsultationPayload = Partial<
  Omit<CreateConsultationPayload, 'patientId' | 'clinicalFindings'>
>;

export const consultationsApi = {
  async list(params?: { patientId?: string; q?: string }): Promise<Consultation[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ consultations: Consultation[] }>>(
      '/consultations',
      { params },
    );
    return res.data.data.consultations;
  },

  async create(payload: CreateConsultationPayload): Promise<Consultation> {
    const res = await apiClient.post<ApiSuccessResponse<{ consultation: Consultation }>>(
      '/consultations',
      payload,
    );
    return res.data.data.consultation;
  },

  async getById(id: string): Promise<Consultation> {
    const res = await apiClient.get<ApiSuccessResponse<{ consultation: Consultation }>>(
      `/consultations/${id}`,
    );
    return res.data.data.consultation;
  },

  async update(id: string, payload: UpdateConsultationPayload): Promise<Consultation> {
    const res = await apiClient.patch<ApiSuccessResponse<{ consultation: Consultation }>>(
      `/consultations/${id}`,
      payload,
    );
    return res.data.data.consultation;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/consultations/${id}`);
  },

  async addFinding(
    consultationId: string,
    payload: CreateClinicalFindingPayload,
  ): Promise<ClinicalFinding> {
    const res = await apiClient.post<ApiSuccessResponse<{ finding: ClinicalFinding }>>(
      `/consultations/${consultationId}/findings`,
      payload,
    );
    return res.data.data.finding;
  },

  async deleteFinding(consultationId: string, findingId: string): Promise<void> {
    await apiClient.delete(`/consultations/${consultationId}/findings/${findingId}`);
  },
};
