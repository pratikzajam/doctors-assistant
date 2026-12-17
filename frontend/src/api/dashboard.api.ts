import { apiClient } from './client';
import { ApiSuccessResponse, DashboardSummary } from '../types';

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const res = await apiClient.get<ApiSuccessResponse<DashboardSummary>>('/dashboard/summary');
    return res.data.data;
  },
};
