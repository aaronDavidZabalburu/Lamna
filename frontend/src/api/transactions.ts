import { buildQueryString, httpClient } from './httpClient';
import type {
  CreateTransactionRequest,
  CreateTransferRequest,
  PagedResponse,
  TransactionQueryParams,
  BulkCreateTransactionsResponse,
  TransactionResponse,
  UpdateTransactionRequest,
} from './types';

export const transactionsApi = {
  list: (params?: TransactionQueryParams, signal?: AbortSignal) => {
    const query = buildQueryString(
      params
        ? {
            type: params.type,
            accountId: params.accountId,
            category: params.category,
            search: params.search,
            from: params.from,
            to: params.to,
            page: params.page,
            size: params.size,
          }
        : undefined,
    );
    return httpClient.get<PagedResponse<TransactionResponse>>(`/api/v1/transactions${query}`, signal);
  },

  getById: (id: string, signal?: AbortSignal) =>
    httpClient.get<TransactionResponse>(`/api/v1/transactions/${encodeURIComponent(id)}`, signal),

  create: (payload: CreateTransactionRequest) =>
    httpClient.post<TransactionResponse>('/api/v1/transactions', payload),

  update: (id: string, payload: UpdateTransactionRequest) =>
    httpClient.put<TransactionResponse>(`/api/v1/transactions/${encodeURIComponent(id)}`, payload),

  remove: (id: string) =>
    httpClient.delete<void>(`/api/v1/transactions/${encodeURIComponent(id)}`),

  createBulk: (items: CreateTransactionRequest[]) =>
    httpClient.post<BulkCreateTransactionsResponse>('/api/v1/transactions/bulk', { items }),

  createTransfer: (payload: CreateTransferRequest) =>
    httpClient.post<TransactionResponse[]>('/api/v1/transactions/transfers', payload),
};
