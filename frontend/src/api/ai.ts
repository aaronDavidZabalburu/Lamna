import { buildQueryString, httpClient, parseApiError } from './httpClient';
import type {
  AiCategorizeRequest,
  AiCategorizeResponse,
  AiChatMode,
  AiChatRequest,
  AiChatResponse,
  AiConversationSummary,
  AiDocumentResponse,
  AiMessageResponse,
} from './types';

export interface AiStreamOptions {
  message: string;
  conversationId?: string | null;
  mode?: AiChatMode;
  signal?: AbortSignal;
  onConversationId?: (conversationId: string) => void;
  onChunk: (chunk: string) => void;
  onDone?: () => void;
}

export interface AnalyzeDocumentPayload {
  file: File;
  note?: string;
  conversationId?: string | null;
}

function dispatchSseFrame(
  rawFrame: string,
  onChunk: (chunk: string) => void,
  onDone?: () => void,
): boolean {
  const lines = rawFrame.split(/\r?\n/);
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) {
      continue;
    }
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      // Quita únicamente el espacio de protocolo SSE tras 'data:' para preservar espacios Markdown
      const value = line.startsWith('data: ') ? line.slice(6) : line.slice(5);
      dataLines.push(value);
    }
  }

  if (eventName === 'done') {
    onDone?.();
    return true;
  }

  if (dataLines.length > 0) {
    const payload = dataLines.join('\n');
    if (payload === '[DONE]') {
      onDone?.();
      return true;
    }
    onChunk(payload);
  }

  return false;
}

export const aiApi = {
  chat: (payload: AiChatRequest, signal?: AbortSignal) =>
    httpClient.post<AiChatResponse>('/api/v1/ai/chat', payload, signal),

  /**
   * Consume el stream SSE de GET /api/v1/ai/chat/stream conservando cookies de sesión,
   * leyendo el header X-Conversation-Id y devolviendo el conversationId resuelto.
   */
  streamChat: async ({
    message,
    conversationId,
    mode = 'ASESOR_FINANCIERO',
    signal,
    onConversationId,
    onChunk,
    onDone,
  }: AiStreamOptions): Promise<string | null> => {
    const query = buildQueryString({
      message,
      conversationId: conversationId ?? undefined,
      mode,
    });
    const url = `/api/v1/ai/chat/stream${query}`;

    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'text/event-stream',
      },
      signal,
    });

    if (!response.ok) {
      throw await parseApiError(response, url);
    }

    const resolvedConversationId = response.headers.get('X-Conversation-Id') ?? conversationId ?? null;
    if (resolvedConversationId) {
      onConversationId?.(resolvedConversationId);
    }

    if (!response.body) {
      onDone?.();
      return resolvedConversationId;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let completed = false;

    try {
      while (!completed) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          if (frame.trim().length === 0) {
            continue;
          }
          if (dispatchSseFrame(frame, onChunk, onDone)) {
            completed = true;
            break;
          }
        }
      }

      if (!completed && buffer.trim().length > 0) {
        completed = dispatchSseFrame(buffer, onChunk, onDone);
      }

      if (!completed) {
        onDone?.();
      }
    } finally {
      reader.releaseLock();
    }

    return resolvedConversationId;
  },

  categorize: (payload: AiCategorizeRequest, signal?: AbortSignal) =>
    httpClient.post<AiCategorizeResponse>('/api/v1/ai/categorize', payload, signal),

  analyzeDocument: ({ file, note, conversationId }: AnalyzeDocumentPayload, signal?: AbortSignal) => {
    const formData = new FormData();
    formData.append('file', file);
    if (note && note.trim().length > 0) {
      formData.append('note', note.trim());
    }
    if (conversationId && conversationId.trim().length > 0) {
      formData.append('conversationId', conversationId.trim());
    }
    return httpClient.post<AiDocumentResponse>('/api/v1/ai/documents/analyze', formData, signal);
  },

  listConversations: (signal?: AbortSignal) =>
    httpClient.get<AiConversationSummary[]>('/api/v1/ai/conversations', signal),

  getConversationMessages: (conversationId: string, signal?: AbortSignal) =>
    httpClient.get<AiMessageResponse[]>(
      `/api/v1/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
      signal,
    ),

  deleteConversation: (conversationId: string) =>
    httpClient.delete<void>(`/api/v1/ai/conversations/${encodeURIComponent(conversationId)}`),
};
