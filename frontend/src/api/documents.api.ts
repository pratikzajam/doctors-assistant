import { apiClient } from './client';
import {
  ApiSuccessResponse,
  DocumentProcessingStatus,
  DocumentType,
  MedicalDocument,
  UncertaintyFlag,
} from '../types';

export interface UploadDocumentPayload {
  file: File;
  patientId: string;
  consultationId?: string;
  title?: string;
  documentType: DocumentType;
  reportDate?: string;
  autoProcess?: boolean;
}

export interface ReviewDocumentPayload {
  title?: string;
  documentType?: DocumentType;
  reportDate?: string | null;
  rawExtractedText?: string | null;
  structuredExtraction?: Record<string, unknown> | null;
  uncertaintyFlags?: UncertaintyFlag[] | null;
  processingStatus: 'VERIFIED' | 'NEEDS_REVIEW';
}

export const documentsApi = {
  async list(params?: {
    patientId?: string;
    status?: DocumentProcessingStatus;
    type?: DocumentType;
  }): Promise<MedicalDocument[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ documents: MedicalDocument[] }>>(
      '/documents',
      { params },
    );
    return res.data.data.documents;
  },

  async upload(payload: UploadDocumentPayload): Promise<MedicalDocument> {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('patientId', payload.patientId);
    formData.append('documentType', payload.documentType);
    if (payload.consultationId) formData.append('consultationId', payload.consultationId);
    if (payload.title) formData.append('title', payload.title);
    if (payload.reportDate) formData.append('reportDate', payload.reportDate);
    formData.append('autoProcess', payload.autoProcess === false ? 'false' : 'true');

    const res = await apiClient.post<ApiSuccessResponse<{ document: MedicalDocument }>>(
      '/documents/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    return res.data.data.document;
  },

  async process(documentId: string): Promise<MedicalDocument> {
    const res = await apiClient.post<ApiSuccessResponse<{ document: MedicalDocument }>>(
      `/documents/${documentId}/process`,
    );
    return res.data.data.document;
  },

  async getById(documentId: string): Promise<MedicalDocument> {
    const res = await apiClient.get<ApiSuccessResponse<{ document: MedicalDocument }>>(
      `/documents/${documentId}`,
    );
    return res.data.data.document;
  },

  async getFileUrl(documentId: string): Promise<{
    signedUrl: string;
    expiresInSeconds: number;
    mimeType: string;
    originalFileName: string;
  }> {
    const res = await apiClient.get<
      ApiSuccessResponse<{
        signedUrl: string;
        expiresInSeconds: number;
        mimeType: string;
        originalFileName: string;
      }>
    >(`/documents/${documentId}/file-url`);
    return res.data.data;
  },

  async review(documentId: string, payload: ReviewDocumentPayload): Promise<MedicalDocument> {
    const res = await apiClient.patch<ApiSuccessResponse<{ document: MedicalDocument }>>(
      `/documents/${documentId}/review`,
      payload,
    );
    return res.data.data.document;
  },

  async remove(documentId: string): Promise<void> {
    await apiClient.delete(`/documents/${documentId}`);
  },
};
