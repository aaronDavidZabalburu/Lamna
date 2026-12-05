import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, authApi, type AuthMeResponse } from '@/api';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

export function useAuth() {
  const queryClient = useQueryClient();

  const query = useQuery<AuthMeResponse | null>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async ({ signal }) => {
      try {
        const data = await authApi.me(signal);
        return data.authenticated ? data : null;
      } catch (error) {
        if (error instanceof ApiError && error.isUnauthorized) {
          return null;
        }
        // Si el backend no responde en local, degradar limpiamente a no autenticado
        return null;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.clear();
    },
  });

  const logout = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Incluso si la sesión ya había caducado, limpiar el estado local
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.clear();
    }
  }, [logoutMutation, queryClient]);

  const user = query.data ?? null;

  return {
    user,
    isAuthenticated: Boolean(user?.authenticated),
    isLoading: query.isPending,
    isLoggingOut: logoutMutation.isPending,
    logout,
    refetch: query.refetch,
  };
}
