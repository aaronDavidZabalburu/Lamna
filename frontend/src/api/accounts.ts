import { httpClient } from './httpClient';
import type {
  AccountResponse,
  CreateAccountRequest,
  JoinAccountRequest,
  UpdateAccountRequest,
} from './types';

export const accountsApi = {
  list: (signal?: AbortSignal) => httpClient.get<AccountResponse[]>('/api/v1/accounts', signal),
  getById: (id: string, signal?: AbortSignal) =>
    httpClient.get<AccountResponse>(`/api/v1/accounts/${encodeURIComponent(id)}`, signal),
  create: (payload: CreateAccountRequest) =>
    httpClient.post<AccountResponse>('/api/v1/accounts', payload),
  update: (id: string, payload: UpdateAccountRequest) =>
    httpClient.put<AccountResponse>(`/api/v1/accounts/${encodeURIComponent(id)}`, payload),
  remove: (id: string) =>
    httpClient.delete<void>(`/api/v1/accounts/${encodeURIComponent(id)}`),
  join: (payload: JoinAccountRequest) =>
    httpClient.post<AccountResponse>('/api/v1/accounts/join', payload),
  leave: (id: string) =>
    httpClient.post<void>(`/api/v1/accounts/${encodeURIComponent(id)}/leave`),
};
