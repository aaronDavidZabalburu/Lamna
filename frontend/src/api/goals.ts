import { httpClient } from './httpClient';
import type { CreateGoalRequest, GoalResponse } from './types';

export const goalsApi = {
  list: (signal?: AbortSignal) =>
    httpClient.get<GoalResponse[]>('/api/v1/goals', signal),

  create: (payload: CreateGoalRequest) =>
    httpClient.post<GoalResponse>('/api/v1/goals', payload),

  contribute: (id: string, amount: number) =>
    httpClient.patch<GoalResponse>(`/api/v1/goals/${encodeURIComponent(id)}/contribute`, { amount }),

  remove: (id: string) =>
    httpClient.delete<void>(`/api/v1/goals/${encodeURIComponent(id)}`),
};
