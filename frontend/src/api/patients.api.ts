import { apiClient } from './client';
import { ApiSuccessResponse, Patient, PatientHistoryResponse } from '../types';

export interface CreatePatientPayload {
  patientCode?: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email?: string;
  address?: string;
  bloodGroup?: string;
  knownAllergies?: string[];
  existingConditions?: string[];
}

export type UpdatePatientPayload = Partial<Omit<CreatePatientPayload, 'patientCode'>>;

export const patientsApi = {
  async list(q?: string): Promise<Patient[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ patients: Patient[] }>>('/patients', {
      params: q ? { q } : undefined,
    });
    return res.data.data.patients;
  },

  async create(payload: CreatePatientPayload): Promise<Patient> {
    const res = await apiClient.post<ApiSuccessResponse<{ patient: Patient }>>('/patients', payload);
    return res.data.data.patient;
  },

  async getById(id: string): Promise<Patient> {
    const res = await apiClient.get<ApiSuccessResponse<{ patient: Patient }>>(`/patients/${id}`);
    return res.data.data.patient;
  },

  async update(id: string, payload: UpdatePatientPayload): Promise<Patient> {
    const res = await apiClient.patch<ApiSuccessResponse<{ patient: Patient }>>(
      `/patients/${id}`,
      payload,
    );
    return res.data.data.patient;
  },

  async getHistory(id: string): Promise<PatientHistoryResponse> {
    const res = await apiClient.get<ApiSuccessResponse<PatientHistoryResponse>>(
      `/patients/${id}/history`,
    );
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/patients/${id}`);
  },
};
