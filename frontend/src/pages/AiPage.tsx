import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import {
  aiApi,
  ApiError,
  type AiDocumentExtraction,
  type AiMessageResponse,
} from '@/api';
import { SafeMarkdown } from '@/components/ai/SafeMarkdown';
import { useQuickAction } from '@/components/layout/AppShell';
import { Icon } from '@/components/ui/Icon';
import { formatCurrency, formatRelativeDate, todayIsoDate } from '@/utils/formatters';

interface UiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string | null;
  extraction?: AiDocumentExtraction | null;
  streaming?: boolean;
}

const QUICK_PROMPTS = [
  '¿En qué categoría gasté más este mes?',
  'Resume mi situación financiera actual',
  '¿Cómo puedo mejorar mi ahorro?',
  'Analiza mis últimos movimientos',
];

function mapHistoryMessages(items: AiMessageResponse[]): UiChatMessage[] {
  return items.map((m, idx) => ({
    id: `hist-${idx}-${m.createdAt}`,
    role: m.role === 'ASISTENTE' ? 'assistant' : 'user',
    content: m.content,
    attachmentName: m.attachmentName,
  }));
}

function formatDocumentBubble(extraction: AiDocumentExtraction): string {
  if (!extraction.financialDocument) {
    return (
      'El archivo adjunto no parece una factura, ticket o recibo. ' +
      (extraction.reason ?? '')
    );
  }
  const lines = [
    '**Documento analizado con Gemini**',
    `- Concepto: ${extraction.concept ?? '—'}`,
    `- Importe: ${extraction.amount !== null ? formatCurrency(extraction.amount, false) : '—'}`,
    `- Tipo: ${extraction.type ?? 'GASTO'}`,
    `- Categoría: ${extraction.category ?? 'OTROS'}`,
    `- Fecha: ${extraction.detectedDate ?? todayIsoDate()}`,
    `- Confianza: ${Math.round(extraction.confidence * 100)}%`,
  ];
  if (extraction.reason) {
    lines.push('', extraction.reason);
  }
  return lines.join('\n');
}

export function AiPage() {
  const queryClient = useQueryClient();
  const { openQuickAction } = useQuickAction();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const conversationsQuery = useQuery({
    queryKey: ['ai', 'conversations'],
    queryFn: ({ signal }) => aiApi.listConversations(signal),
  });

  const deleteConvMutation = useMutation({
    mutationFn: (id: string) => aiApi.deleteConversation(id),
    onSuccess: async (_data, deletedId) => {
      await queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
      if (deletedId === conversationId) {
        setConversationId(null);
        setMessages([]);
      }
      toast.success('Conversación eliminada');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar la conversación');
    },
  });

  const analyzeDocMutation = useMutation({
    mutationFn: ({ file, note }: { file: File; note?: string }) =>
      aiApi.analyzeDocument({
        file,
        note,
        conversationId,
      }),
    onSuccess: async (res, vars) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `doc-user-${Date.now()}`,
          role: 'user',
          content: vars.note?.trim() || `Documento adjunto: ${res.fileName}`,
          attachmentName: res.fileName,
        },
        {
          id: `doc-ai-${Date.now() + 1}`,
          role: 'assistant',
          content: formatDocumentBubble(res.extraction),
          extraction: res.extraction,
        },
      ]);
      await queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo analizar el documento');
    },
  });

  // Auto-scroll suave al último mensaje
  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  // Limpiar stream si el usuario cambia de ruta
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Auto-ajuste de altura del textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);

  const startNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setConversationId(null);
    setMessages([]);
    setInput('');
  };

  const handleLoadConversation = async (id: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setLoadingHistoryId(id);
    try {
      const history = await aiApi.getConversationMessages(id);
      setConversationId(id);
      setMessages(mapHistoryMessages(history));
      setHistoryOpen(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo cargar el historial');
    } finally {
      setLoadingHistoryId(null);
    }
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isStreaming || analyzeDocMutation.isPending) {
      return;
    }

    setInput('');
    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: text },
      { id: assistantMsgId, role: 'assistant', content: '', streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    let receivedAnyChunk = false;

    try {
      const resolvedId = await aiApi.streamChat({
        message: text,
        conversationId,
        mode: 'ASESOR_FINANCIERO',
        signal: controller.signal,
        onConversationId: (id) => setConversationId(id),
        onChunk: (chunk) => {
          receivedAnyChunk = true;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m)),
          );
        },
        onDone: () => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m)),
          );
        },
      });

      if (resolvedId) {
        setConversationId(resolvedId);
      }
      await queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
    } catch (err) {
      if (controller.signal.aborted) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, streaming: false, content: m.content || '(Respuesta detenida)' }
              : m,
          ),
        );
        return;
      }

      // Fallback automático a POST /api/v1/ai/chat si el stream SSE falla antes de entregar texto
      if (!receivedAnyChunk) {
        try {
          const fallback = await aiApi.chat({
            message: text,
            conversationId,
            mode: 'ASESOR_FINANCIERO',
          });
          setConversationId(fallback.conversationId);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: fallback.reply, streaming: false }
                : m,
            ),
          );
          await queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
          return;
        } catch (fallbackErr) {
          const msg =
            fallbackErr instanceof ApiError
              ? fallbackErr.message
              : 'El asistente de IA no está disponible en este momento.';
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: msg, streaming: false } : m,
            ),
          );
          toast.error(msg);
          return;
        }
      }

      const msg = err instanceof ApiError ? err.message : 'Se interrumpió la respuesta de la IA.';
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m)),
      );
      toast.error(msg);
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const note = input.trim() || undefined;
    setInput('');
    analyzeDocMutation.mutate({ file, note });
    event.target.value = '';
  };

  const handleSaveExtracted = (extraction: AiDocumentExtraction) => {
    openQuickAction(extraction.type === 'INGRESO' ? 'INGRESO' : 'GASTO', {
      mode: extraction.type === 'INGRESO' ? 'INGRESO' : 'GASTO',
      concept: extraction.concept ?? '',
      amount: extraction.amount !== null ? String(extraction.amount).replace('.', ',') : '',
      category: extraction.category ?? 'OTROS',
      date: extraction.detectedDate ?? todayIsoDate(),
    });
  };

  const conversations = conversationsQuery.data ?? [];

  return (
    <>
      <section className="flex min-h-[calc(100dvh-10rem)] flex-col pb-24 md:min-h-[calc(100dvh-5rem)] md:pb-24">
        {/* Header compacto */}
        <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-2 bg-surface/92 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/logo-transparente.svg"
              alt="Lamna IA"
              width={28}
              height={28}
              className="h-7 w-7"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight leading-tight">Lamna IA</h1>
              <p className="text-[11px] text-text-muted">Asesor financiero con Gemini</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Historial de conversaciones"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-surface-container px-3.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-container-high"
            >
              <Icon name="history" size={18} />
              <span className="hidden sm:inline">Historial</span>
            </button>

            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-full bg-primary-container px-3.5 text-xs font-semibold text-on-primary-container transition-opacity hover:opacity-90"
            >
              <Icon name="add" size={18} />
              <span>Nuevo chat</span>
            </button>
          </div>
        </header>

        {/* Área de mensajes */}
        <div className="flex flex-1 flex-col gap-4 pt-4">
          {messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center gap-6 py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-primary-container">
                <img
                  src="/icons/logo-transparente.svg"
                  alt="Lamna IA"
                  width={42}
                  height={42}
                  className="h-10.5 w-10.5"
                />
              </div>

              <div className="max-w-md space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight">
                  ¿En qué puedo ayudarte hoy?
                </h2>
                <p className="text-sm text-text-muted">
                  Pregúntame sobre tus saldos, cómo organizar tu ahorro o adjunta una foto o PDF de un ticket.
                </p>
              </div>

              <div className="flex max-w-xl flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="cursor-pointer rounded-full bg-surface-container px-4 py-2.5 text-left text-xs font-semibold text-text-primary transition-colors hover:bg-surface-container-high sm:text-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-[22px] rounded-br-md bg-primary-container px-4 py-3 text-sm text-on-primary-container sm:max-w-[75%]">
                      {msg.attachmentName && (
                        <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-surface-container/50 px-2.5 py-1 text-xs font-semibold">
                          <Icon name="description" size={15} />
                          <span className="max-w-44 truncate">{msg.attachmentName}</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                      <img
                        src="/icons/logo-transparente.svg"
                        alt="Lamna"
                        width={20}
                        height={20}
                        className="h-5 w-5"
                      />
                    </span>

                    <div className="max-w-[86%] rounded-[22px] rounded-bl-md bg-surface-container px-4 py-3 text-text-primary sm:max-w-[78%]">
                      {msg.streaming && !msg.content ? (
                        <div
                          className="flex items-center gap-1.5 py-1.5"
                          aria-label="Lamna IA está escribiendo"
                        >
                          <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                        </div>
                      ) : (
                        <SafeMarkdown content={msg.content} />
                      )}

                      {msg.extraction?.financialDocument && (
                        <button
                          type="button"
                          onClick={() => handleSaveExtracted(msg.extraction!)}
                          className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-opacity hover:opacity-95"
                        >
                          <Icon name="add_circle" size={16} />
                          <span>Revisar y guardar movimiento</span>
                        </button>
                      )}
                    </div>
                  </div>
                ),
              )}

              {analyzeDocMutation.isPending && (
                <div className="flex items-center gap-2.5 text-xs font-medium text-text-muted">
                  <Icon name="document_scanner" filled size={18} className="animate-pulse text-primary" />
                  <span>Analizando documento con Gemini…</span>
                </div>
              )}

              <div ref={bottomAnchorRef} />
            </div>
          )}
        </div>
      </section>

      {/* Barra de entrada inferior fija encima de la Bottom Bar en móvil */}
      <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-30 bg-surface/95 px-3 py-2.5 backdrop-blur-md md:bottom-0 md:left-64 md:px-6 md:py-4 md:pb-safe">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-3xl items-end gap-2 rounded-[28px] bg-surface-container p-1.5"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={isStreaming || analyzeDocMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Adjuntar ticket o documento PDF"
            title="Adjuntar imagen o PDF de ticket"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:bg-surface-container-highest hover:text-text-primary disabled:opacity-45"
          >
            <Icon name="attach_file" size={20} />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={2000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pregunta a Lamna IA o adjunta un ticket…"
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent py-2 text-base text-text-primary outline-none placeholder:text-text-muted"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label="Detener respuesta"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-danger-container text-on-danger-container"
            >
              <Icon name="stop" filled size={20} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || analyzeDocMutation.isPending}
              aria-label="Enviar mensaje"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary transition-opacity hover:opacity-95 disabled:opacity-40"
            >
              <Icon name="arrow_upward" size={20} />
            </button>
          )}
        </form>
      </div>

      {/* Bottom Sheet de Historial de Conversaciones */}
      <Drawer.Root open={historyOpen} onOpenChange={setHistoryOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
            <div className="flex shrink-0 justify-center pt-3 pb-1.5">
              <div className="h-1 w-10 rounded-full bg-text-muted/35" />
            </div>

            <div className="flex shrink-0 items-center justify-between px-5 pt-1 pb-3">
              <div>
                <Drawer.Title className="text-lg font-bold tracking-tight">
                  Historial de conversaciones
                </Drawer.Title>
                <Drawer.Description className="text-xs text-text-muted">
                  Retoma cualquier consulta anterior con memoria restaurada
                </Drawer.Description>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Cerrar historial"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-6">
              {conversationsQuery.isPending && (
                <div className="flex flex-col gap-2 animate-pulse">
                  {[1, 2, 3].map((k) => (
                    <div key={k} className="h-16 rounded-[20px] bg-surface-container-high" />
                  ))}
                </div>
              )}

              {!conversationsQuery.isPending && conversations.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <Icon name="forum" size={28} className="text-text-muted" />
                  <p className="text-sm font-semibold">Sin conversaciones guardadas</p>
                  <p className="text-xs text-text-muted">
                    Tus consultas a Lamna IA aparecerán aquí automáticamente.
                  </p>
                </div>
              )}

              {conversations.length > 0 && (
                <div className="flex flex-col gap-2">
                  {conversations.map((conv) => {
                    const active = conv.id === conversationId;
                    const loadingThis = loadingHistoryId === conv.id;
                    return (
                      <div
                        key={conv.id}
                        className={`flex items-center gap-2 rounded-[20px] p-2 transition-colors ${
                          active ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={loadingThis}
                          onClick={() => void handleLoadConversation(conv.id)}
                          className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 px-2.5 py-1.5 text-left"
                        >
                          <p className="truncate text-sm font-semibold">
                            {loadingThis ? 'Cargando conversación…' : conv.title}
                          </p>
                          <p className="text-[11px] opacity-75">
                            {conv.messageCount} mensajes · {formatRelativeDate(conv.updatedAt)}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={deleteConvMutation.isPending}
                          onClick={() => deleteConvMutation.mutate(conv.id)}
                          aria-label={`Eliminar conversación ${conv.title}`}
                          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-danger transition-colors hover:bg-danger-container hover:text-on-danger-container"
                        >
                          <Icon name="delete" size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
