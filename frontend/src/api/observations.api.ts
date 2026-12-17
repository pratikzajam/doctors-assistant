import { apiClient } from './client';
import {
  ApiSuccessResponse,
  MedicalObservation,
  ObservationTrendSeries,
  ObservationVerificationStatus,
} from '../types';

export interface CreateObservationPayload {
  patientId: string;
  consultationId?: string | null;
  documentId?: string | null;
  testName: string;
  numericValue?: number | null;
  valueText?: string | null;
  unit?: string | null;
  referenceRangeMin?: number | null;
  referenceRangeMax?: number | null;
  referenceRangeText?: string | null;
  testDate: string;
  uncertaintyReason?: string | null;
  verificationStatus?: ObservationVerificationStatus;
}

export type UpdateObservationPayload = Partial<
  Omit<CreateObservationPayload, 'patientId' | 'consultationId' | 'documentId'>
>;

export const observationsApi = {
  async list(params?: {
    patientId?: string;
    testKey?: string;
    abnormalOnly?: boolean;
    status?: ObservationVerificationStatus;
  }): Promise<MedicalObservation[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ observations: MedicalObservation[] }>>(
      '/observations',
      {
        params: {
          ...params,
          abnormalOnly: params?.abnormalOnly ? 'true' : undefined,
        },
      },
    );
    return res.data.data.observations;
  },

  async create(payload: CreateObservationPayload): Promise<MedicalObservation> {
    const res = await apiClient.post<ApiSuccessResponse<{ observation: MedicalObservation }>>(
      '/observations',
      payload,
    );
    return res.data.data.observation;
  },

  async update(id: string, payload: UpdateObservationPayload): Promise<MedicalObservation> {
    const res = await apiClient.patch<ApiSuccessResponse<{ observation: MedicalObservation }>>(
      `/observations/${id}`,
      payload,
    );
    return res.data.data.observation;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/observations/${id}`);
  },

  async getPatientTrends(patientId: string, testKey?: string): Promise<ObservationTrendSeries[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ trends: ObservationTrendSeries[] }>>(
      `/observations/patient/${patientId}/trends`,
      { params: testKey ? { testKey } : undefined },
    );
    return res.data.data.trends;
  },
};
