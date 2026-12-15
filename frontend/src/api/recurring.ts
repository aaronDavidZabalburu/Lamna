import { httpClient } from './httpClient';
import type { RecurringResponse, CreateRecurringRequest } from './types';

export const recurringApi = {
  list: (signal?: AbortSignal) =>
    httpClient.get<RecurringResponse[]>('/api/v1/recurring', signal),

  create: (payload: CreateRecurringRequest) =>
    httpClient.post<RecurringResponse>('/api/v1/recurring', payload),

  toggle: (id: string) =>
    httpClient.patch<RecurringResponse>(`/api/v1/recurring/${encodeURIComponent(id)}/toggle`),

  remove: (id: string) =>
    httpClient.delete<void>(`/api/v1/recurring/${encodeURIComponent(id)}`),
};
