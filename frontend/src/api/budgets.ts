import { httpClient } from './httpClient';
import type { BudgetResponse } from './types';

export const budgetsApi = {
  list: (signal?: AbortSignal) =>
    httpClient.get<BudgetResponse[]>('/api/v1/budgets', signal),

  upsert: (category: string, monthlyLimit: number) =>
    httpClient.put<BudgetResponse[]>('/api/v1/budgets', { category, monthlyLimit }),

  remove: (category: string) =>
    httpClient.delete<BudgetResponse[]>(`/api/v1/budgets/${encodeURIComponent(category)}`),
};
