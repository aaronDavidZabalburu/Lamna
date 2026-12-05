import { buildQueryString, httpClient } from './httpClient';
import type { AnalyticsQueryParams, AnalyticsResponse } from './types';

export const analyticsApi = {
  get: (params?: AnalyticsQueryParams, signal?: AbortSignal) => {
    const query = buildQueryString(
      params
        ? {
            period: params.period,
            date: params.date,
            accountId: params.accountId,
          }
        : undefined,
    );
    return httpClient.get<AnalyticsResponse>(`/api/v1/analytics${query}`, signal);
  },
};
