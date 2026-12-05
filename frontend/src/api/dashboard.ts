import { httpClient } from './httpClient';
import type { DashboardResponse } from './types';

export const dashboardApi = {
  get: (signal?: AbortSignal) => httpClient.get<DashboardResponse>('/api/v1/dashboard', signal),
};
