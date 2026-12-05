import { httpClient } from './httpClient';
import type { AuthMeResponse, LogoutResponse } from './types';

export const authApi = {
  me: (signal?: AbortSignal) => httpClient.get<AuthMeResponse>('/api/v1/auth/me', signal),
  logout: () => httpClient.post<LogoutResponse>('/api/v1/auth/logout'),
};
