package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.AiCategorizeRequest;
import com.lamna.api.v1.dto.AiCategorizeResponse;
import com.lamna.api.v1.dto.AiChatRequest;
import com.lamna.api.v1.dto.AiChatResponse;
import com.lamna.api.v1.dto.AiConversationSummary;
import com.lamna.api.v1.dto.AiDocumentExtraction;
import com.lamna.api.v1.dto.AiDocumentResponse;
import com.lamna.api.v1.dto.AiMessageResponse;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.chat.dto.ConversacionSummaryDTO;
import com.lamna.chat.dto.MensajeHistorialDTO;
import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.chat.service.ConversacionService;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.ia.AnalisisDocumentoService;
import com.lamna.finance.ia.AnalisisTransaccionService;
import com.lamna.finance.ia.CategorizacionDTO;
import com.lamna.finance.ia.DocumentoExtraccionDTO;
import com.lamna.finance.service.CuentaService;
import com.lamna.shared.AsesorProperties;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.util.StringUtils;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import reactor.core.publisher.Flux;

import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Validated
@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
public class AiApiController {

    private static final String PROMPT_ASESOR = "asesor";
    private static final int MAX_ACCOUNT_NAME_LENGTH = 50;
    private static final int MAX_CONVERSATION_ID_LENGTH = 36;

    private static final String CONTEXT_SUFFIX = """


            Contexto financiero actual del usuario (saldos de sus cuentas): {contextoFinanciero}
            Úsalo como referencia para personalizar tu consejo, sin repetirlo literalmente salvo que sea relevante.
            """;

    private static final String PROVIDER_UNAVAILABLE_MESSAGE =
            "El proveedor de IA seleccionado no está disponible en este momento. "
                    + "Inténtalo de nuevo más tarde o prueba con otro motor.";

    private final CurrentUserResolver currentUserResolver;
    private final ModelRouter modelRouter;
    private final AsesorProperties asesorProperties;
    private final CuentaService cuentaService;
    private final ConversacionService conversacionService;
    private final AnalisisTransaccionService analisisTransaccionService;
    private final AnalisisDocumentoService analisisDocumentoService;

    @PostMapping("/chat")
    public ResponseEntity<AiChatResponse> chat(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody AiChatRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        TaskType taskType = resolveChatMode(request.mode());
        String conversationId = normalizeConversationId(request.conversationId());
        String email = usuario.getEmail();
        String memoryKey = ConversacionService.claveMemoria(email, conversationId);

        log.debug("POST /api/v1/ai/chat ({}) para {} en conversación {}", taskType, email, conversationId);

        ChatClient client = modelRouter.getCliente(taskType);
        ChatResponse chatResponse;

        if (taskType == TaskType.CHAT_SIMPLE) {
            chatResponse = client.prompt()
                    .user(request.message())
                    .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, memoryKey))
                    .call()
                    .chatResponse();
        } else {
            String financialContext = buildFinancialContext(usuario.getId());
            String systemWithContext = asesorProperties.systemPrompts().get(PROMPT_ASESOR) + CONTEXT_SUFFIX;

            chatResponse = client.prompt()
                    .system(s -> s.text(systemWithContext).param("contextoFinanciero", financialContext))
                    .user(request.message())
                    .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, memoryKey))
                    .call()
                    .chatResponse();
        }

        AiChatResponse dto = buildChatResponse(chatResponse, taskType, conversationId);
        persistTurnSafely(email, conversationId, request.message(), null, dto.reply());

        return ResponseEntity.ok()
                .header("X-Conversation-Id", conversationId)
                .body(dto);
    }

    @GetMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<String>> streamChat(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestParam @NotBlank @Size(max = 2000) String message,
            @RequestParam(required = false) String conversationId,
            @RequestParam(defaultValue = "ASESOR_FINANCIERO") TaskType mode,
            HttpServletResponse response
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        TaskType taskType = resolveChatMode(mode);
        String id = normalizeConversationId(conversationId);
        String email = usuario.getEmail();
        response.setHeader("X-Conversation-Id", id);
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-cache, no-transform");
        response.setHeader("X-Accel-Buffering", "no");

        log.debug("GET /api/v1/ai/chat/stream ({}) para {} en conversación {}", taskType, email, id);

        final ChatClient client;
        try {
            client = modelRouter.getCliente(taskType);
        } catch (ProveedorNoDisponibleException ex) {
            log.warn("Proveedor no disponible para stream v1 ({}) de {}: {}", taskType, email, ex.getMessage());
            return Flux.just(sseChunk(PROVIDER_UNAVAILABLE_MESSAGE), sseDone());
        }

        String financialContext = buildFinancialContext(usuario.getId());
        String systemWithContext = asesorProperties.systemPrompts().get(PROMPT_ASESOR) + CONTEXT_SUFFIX;
        String memoryKey = ConversacionService.claveMemoria(email, id);
        StringBuilder accumulated = new StringBuilder();

        Flux<ServerSentEvent<String>> chunks = client.prompt()
                .system(s -> s.text(systemWithContext).param("contextoFinanciero", financialContext))
                .user(message)
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, memoryKey))
                .stream()
                .content()
                .filter(token -> token != null && !token.isEmpty())
                .doOnNext(accumulated::append)
                .map(AiApiController::sseChunk)
                .doOnComplete(() -> {
                    if (!accumulated.isEmpty()) {
                        persistTurnSafely(email, id, message, null, accumulated.toString());
                    }
                })
                .onErrorResume(ex -> {
                    Throwable root = ex;
                    while (root.getCause() != null && root.getCause() != root) {
                        root = root.getCause();
                    }
                    log.error("Error durante streaming SSE v1 ({}): {}", taskType, root.getMessage(), ex);
                    return Flux.just(sseChunk(PROVIDER_UNAVAILABLE_MESSAGE));
                });

        return chunks.concatWith(Flux.just(sseDone()));
    }

    @PostMapping("/categorize")
    public ResponseEntity<AiCategorizeResponse> categorize(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody AiCategorizeRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("POST /api/v1/ai/categorize para {}: '{}'", usuario.getEmail(), request.concept());

        CategorizacionDTO result = analisisTransaccionService.categorizar(
                usuario.getId(), request.concept(), request.type());

        return ResponseEntity.ok(new AiCategorizeResponse(
                result.categoria(),
                result.nivelConfianza(),
                result.justificacion()
        ));
    }

    @PostMapping(value = "/documents/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AiDocumentResponse> analyzeDocument(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestPart("file") MultipartFile file,
            @RequestParam(required = false) String note,
            @RequestParam(required = false) String conversationId
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        String id = normalizeConversationId(conversationId);
        String safeFileName = sanitizeFileName(file.getOriginalFilename());

        log.info("POST /api/v1/ai/documents/analyze '{}' de {} en conversación {}",
                safeFileName, usuario.getEmail(), id);

        DocumentoExtraccionDTO extraction = analisisDocumentoService.analizarDocumento(usuario.getId(), file);
        String cleanNote = StringUtils.hasText(note) ? truncate(note.trim(), 2000) : null;
        conversacionService.registrarTurno(
                usuario.getEmail(), id, cleanNote, safeFileName, formatExtractionSummary(extraction));

        AiDocumentResponse body = new AiDocumentResponse(
                id,
                safeFileName,
                new AiDocumentExtraction(
                        extraction.esDocumentoFinanciero(),
                        extraction.concepto(),
                        extraction.importe(),
                        extraction.tipo(),
                        extraction.categoria(),
                        extraction.fechaDetectada(),
                        extraction.nivelConfianza(),
                        extraction.justificacion()
                )
        );

        return ResponseEntity.ok()
                .header("X-Conversation-Id", id)
                .body(body);
    }

    @GetMapping("/conversations")
    public ResponseEntity<List<AiConversationSummary>> listConversations(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/ai/conversations para {}", usuario.getEmail());

        List<AiConversationSummary> conversations = conversacionService
                .listarConversaciones(usuario.getEmail())
                .stream()
                .map(this::toConversationSummary)
                .toList();
        return ResponseEntity.ok(conversations);
    }

    @GetMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<List<AiMessageResponse>> getConversationMessages(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String conversationId
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/ai/conversations/{}/messages para {}", conversationId, usuario.getEmail());

        List<AiMessageResponse> messages = conversacionService
                .obtenerMensajesYRehidratarMemoria(usuario.getEmail(), conversationId)
                .stream()
                .map(this::toMessageResponse)
                .toList();
        return ResponseEntity.ok(messages);
    }

    @DeleteMapping("/conversations/{conversationId}")
    public ResponseEntity<Void> deleteConversation(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String conversationId
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("DELETE /api/v1/ai/conversations/{} para {}", conversationId, usuario.getEmail());

        conversacionService.eliminarConversacion(usuario.getEmail(), conversationId);
        return ResponseEntity.noContent().build();
    }

    private AiConversationSummary toConversationSummary(ConversacionSummaryDTO dto) {
        return new AiConversationSummary(dto.id(), dto.titulo(), dto.updatedAt(), dto.totalMensajes());
    }

    private AiMessageResponse toMessageResponse(MensajeHistorialDTO dto) {
        return new AiMessageResponse(dto.rol(), dto.contenido(), dto.adjuntoNombre(), dto.fecha());
    }

    private static TaskType resolveChatMode(TaskType requested) {
        if (requested == null) {
            return TaskType.ASESOR_FINANCIERO;
        }
        if (requested != TaskType.ASESOR_FINANCIERO && requested != TaskType.CHAT_SIMPLE) {
            throw new IllegalArgumentException(
                    "Modo de chat no válido. Valores permitidos: ASESOR_FINANCIERO, CHAT_SIMPLE");
        }
        return requested;
    }

    private String buildFinancialContext(UUID usuarioId) {
        List<CuentaResponseDTO> accounts = cuentaService.listarCuentasPorUsuario(usuarioId);
        if (accounts.isEmpty()) {
            return "el usuario todavía no tiene cuentas registradas";
        }
        return accounts.stream()
                .map(acc -> "%s (%s): %s€".formatted(
                        cleanAccountName(acc.nombre()),
                        acc.tipo(),
                        acc.saldo().setScale(2, RoundingMode.HALF_UP).toPlainString()))
                .collect(Collectors.joining(", "));
    }

    private static String cleanAccountName(String raw) {
        String clean = raw.replaceAll("[\\r\\n]+", " ").trim();
        return clean.length() > MAX_ACCOUNT_NAME_LENGTH
                ? clean.substring(0, MAX_ACCOUNT_NAME_LENGTH)
                : clean;
    }

    private AiChatResponse buildChatResponse(ChatResponse response, TaskType taskType, String conversationId) {
        if (response == null || response.getResult() == null) {
            throw new IllegalStateException("El modelo no devolvió ninguna respuesta para la tarea " + taskType);
        }
        String model = response.getMetadata() != null && StringUtils.hasText(response.getMetadata().getModel())
                ? response.getMetadata().getModel()
                : taskType.name();

        return new AiChatResponse(
                response.getResult().getOutput().getText(),
                model,
                conversationId
        );
    }

    private void persistTurnSafely(
            String email,
            String conversationId,
            String userMessage,
            String attachmentName,
            String assistantReply
    ) {
        try {
            conversacionService.registrarTurno(email, conversationId, userMessage, attachmentName, assistantReply);
        } catch (Exception ex) {
            log.warn("No se pudo persistir el turno de la conversación {}: {}", conversationId, ex.getMessage());
        }
    }

    private static ServerSentEvent<String> sseChunk(String text) {
        String encoded = " " + text.replace("\r\n", "\n").replace("\n", "\n ");
        return ServerSentEvent.<String>builder().data(encoded).build();
    }

    private static ServerSentEvent<String> sseDone() {
        return ServerSentEvent.<String>builder().event("done").data("[DONE]").build();
    }

    private static String normalizeConversationId(String conversationId) {
        if (!StringUtils.hasText(conversationId)) {
            return UUID.randomUUID().toString();
        }
        String id = conversationId.trim();
        return id.length() > MAX_CONVERSATION_ID_LENGTH ? id.substring(0, MAX_CONVERSATION_ID_LENGTH) : id;
    }

    private static String sanitizeFileName(String original) {
        if (!StringUtils.hasText(original)) {
            return "documento";
        }
        String clean = StringUtils.getFilename(original.replace('\\', '/'));
        clean = clean == null ? "documento" : clean.replaceAll("[\\r\\n\\t]", " ").trim();
        return truncate(clean.isEmpty() ? "documento" : clean, 150);
    }

    private static String truncate(String text, int max) {
        return text.length() > max ? text.substring(0, max) : text;
    }

    private static String formatExtractionSummary(DocumentoExtraccionDTO e) {
        if (!e.esDocumentoFinanciero()) {
            return "El archivo no parece una factura, ticket o recibo. "
                    + (StringUtils.hasText(e.justificacion()) ? e.justificacion() : "");
        }
        return """
                **Documento analizado**

                - Concepto: %s
                - Importe: %s EUR
                - Tipo: %s
                - Categoría: %s
                - Fecha: %s
                - Confianza: %d%%

                Pendiente de validación por el usuario.""".formatted(
                e.concepto() != null ? e.concepto() : "-",
                e.importe() != null ? e.importe().toPlainString() : "-",
                e.tipo() != null ? e.tipo().name() : "-",
                e.categoria() != null ? e.categoria() : "-",
                e.fechaDetectada() != null ? e.fechaDetectada().toString() : "-",
                Math.round(e.nivelConfianza() * 100));
    }
}
