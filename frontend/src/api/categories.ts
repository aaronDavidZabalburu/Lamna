import { httpClient } from './httpClient';
import type {
  CategoriesCatalogResponse,
  CategoryItemResponse,
  CreateCategoryRequest,
} from './types';

export const categoriesApi = {
  list: (signal?: AbortSignal) =>
    httpClient.get<CategoriesCatalogResponse>('/api/v1/categories', signal),

  create: (payload: CreateCategoryRequest) =>
    httpClient.post<CategoryItemResponse>('/api/v1/categories', payload),

  remove: (id: string) =>
    httpClient.delete<void>(`/api/v1/categories/${encodeURIComponent(id)}`),
};
