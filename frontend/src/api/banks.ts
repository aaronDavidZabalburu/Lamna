import { buildQueryString, httpClient } from './httpClient';
import type { BankCategory, BankInfo } from './types';

export const banksApi = {
  list: (category?: BankCategory, signal?: AbortSignal) =>
    httpClient.get<BankInfo[]>(`/api/v1/banks${buildQueryString({ category })}`, signal),
};
