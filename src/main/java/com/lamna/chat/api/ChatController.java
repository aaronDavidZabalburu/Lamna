package com.lamna.chat.api;

import com.lamna.chat.dto.ChatRequestDTO;
import com.lamna.chat.dto.ChatResponseDTO;
import com.lamna.chat.dto.MensajeHistorialDTO;
import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.ProveedorNoDisponibleException;
import com.lamna.chat.routing.TaskType;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.service.CuentaService;
import com.lamna.shared.AsesorProperties;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Validated
@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private static final String PROMPT_ASESOR = "asesor";
    private static final int MAX_LONGITUD_NOMBRE_CUENTA = 50;

    /**
     * Plantilla de sistema: el prompt base del asesor más el contexto financiero.
     * El contexto se pasa como parámetro ({contextoFinanciero}) y no concatenado,
     * así el texto del usuario (p. ej. nombres de cuenta) nunca se interpreta como
     * plantilla.
     */
    private static final String SUFIJO_CONTEXTO = """


            Contexto financiero actual del usuario (saldos de sus cuentas): {contextoFinanciero}
            Úsalo como referencia para personalizar tu consejo, sin repetirlo literalmente salvo que sea relevante.
            """;

    private final ModelRouter modelRouter;
    private final AsesorProperties asesorProperties;
    private final ChatMemory chatMemory;
    private final CuentaService cuentaService;

    @PostMapping
    public ChatResponseDTO chat(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody ChatRequestDTO peticion) {
        String conversationId = idConversacionODefecto(peticion.conversationId());
        log.debug("Chat simple en la conversación {}", conversationId);

        ChatClient cliente = modelRouter.getCliente(TaskType.CHAT_SIMPLE);

        ChatResponse respuesta = cliente.prompt()
                .user(peticion.mensaje())
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, claveMemoria(oauth2User, conversationId)))
                .call()
                .chatResponse();

        return construirRespuesta(respuesta, TaskType.CHAT_SIMPLE, conversationId);
    }

    @PostMapping("/asesor")
    public ChatResponseDTO asesor(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody ChatRequestDTO peticion) {
        String conversationId = idConversacionODefecto(peticion.conversationId());
        String email = emailDe(oauth2User);
        log.debug("Consulta al asesor financiero de {} en la conversación {}", email, conversationId);

        ChatClient cliente = modelRouter.getCliente(TaskType.ASESOR_FINANCIERO);

        String resumenSaldos = resumenSaldos(email);
        String systemConContexto = asesorProperties.systemPrompts().get(PROMPT_ASESOR) + SUFIJO_CONTEXTO;

        ChatResponse respuesta = cliente.prompt()
                .system(s -> s.text(systemConContexto).param("contextoFinanciero", resumenSaldos))
                .user(peticion.mensaje())
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, claveMemoria(oauth2User, conversationId)))
                .call()
                .chatResponse();

        return construirRespuesta(respuesta, TaskType.ASESOR_FINANCIERO, conversationId);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> stream(
            @RequestParam @NotBlank String mensaje,
            @RequestParam(required = false) String conversationId,
            @RequestParam(defaultValue = "ASESOR_FINANCIERO") TaskType modo,
            HttpServletResponse response,
            @AuthenticationPrincipal OAuth2User oauth2User) {
        String id = idConversacionODefecto(conversationId);
        String email = emailDe(oauth2User);
        response.setHeader("X-Conversation-Id", id);

        log.debug("Iniciando stream SSE ({}) para {} en la conversación {}", modo, email, id);

        final ChatClient cliente;
        try {
            cliente = modelRouter.getCliente(modo);
        } catch (ProveedorNoDisponibleException ex) {
            log.warn("Proveedor no disponible para el stream SSE ({}) de {}: {}", modo, email, ex.getMessage());
            return Flux.just(" ⚠️ El proveedor de IA seleccionado no está disponible en este momento. Prueba con otro motor o inténtalo más tarde.");
        }

        String resumenSaldos = resumenSaldos(email);
        String systemConContexto = asesorProperties.systemPrompts().get(PROMPT_ASESOR) + SUFIJO_CONTEXTO;

        return cliente.prompt()
                .system(s -> s.text(systemConContexto).param("contextoFinanciero", resumenSaldos))
                .user(mensaje)
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, claveMemoria(oauth2User, id)))
                .stream()
                .content()
                .filter(t -> t != null && !t.isBlank())
                .map(t -> " " + t)
                .onErrorResume(ex -> {
                    Throwable causa = ex;
                    while (causa.getCause() != null && causa.getCause() != causa) {
                        causa = causa.getCause();
                    }
                    log.error("Error durante el streaming SSE con el modo {}: {}", modo, causa.getMessage(), ex);
                    return Flux.just(" ⚠️ El proveedor de IA seleccionado no está disponible en este momento. Inténtalo de nuevo más tarde o prueba con otro motor.");
                });
    }

    @DeleteMapping("/{conversationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void borrarConversacion(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String conversationId) {
        log.info("Borrando la conversación {}", conversationId);
        chatMemory.clear(claveMemoria(oauth2User, conversationId));
    }

    @GetMapping("/{conversationId}/historial")
    public List<MensajeHistorialDTO> historial(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable String conversationId) {
        // ChatMemory (Spring AI 1.1) no admite límite en get(): la ventana la fija
        // MessageWindowChatMemory
        return chatMemory.get(claveMemoria(oauth2User, conversationId)).stream()
                .map(mensaje -> MensajeHistorialDTO.builder()
                        .rol(mensaje.getMessageType().name())
                        .contenido(mensaje.getText())
                        .build())
                .toList();
    }

    private String idConversacionODefecto(String conversationId) {
        return StringUtils.hasText(conversationId) ? conversationId : UUID.randomUUID().toString();
    }

    /**
     * La memoria es global a la aplicación; se antepone el email para que un
     * usuario
     * no pueda leer ni borrar las conversaciones de otro conociendo (o adivinando)
     * su ID.
     */
    private String claveMemoria(OAuth2User oauth2User, String conversationId) {
        return emailDe(oauth2User) + "::" + conversationId;
    }

    private String emailDe(OAuth2User oauth2User) {
        return oauth2User.getAttribute("email");
    }

    private String resumenSaldos(String email) {
        List<CuentaResponseDTO> cuentas = cuentaService.listarCuentasPorEmail(email);
        if (cuentas.isEmpty()) {
            return "el usuario todavía no tiene cuentas registradas";
        }
        return cuentas.stream()
                .map(cuenta -> "%s (%s): %s€".formatted(
                        limpiar(cuenta.nombre()),
                        cuenta.tipo(),
                        cuenta.saldo().setScale(2, RoundingMode.HALF_UP).toPlainString()))
                .collect(Collectors.joining(", "));
    }

    /**
     * Evita que un nombre de cuenta malicioso introduzca saltos de línea o texto
     * excesivo en el prompt.
     */
    private String limpiar(String texto) {
        String limpio = texto.replaceAll("[\\r\\n]+", " ").trim();
        return limpio.length() > MAX_LONGITUD_NOMBRE_CUENTA
                ? limpio.substring(0, MAX_LONGITUD_NOMBRE_CUENTA)
                : limpio;
    }

    private ChatResponseDTO construirRespuesta(ChatResponse respuesta, TaskType tarea, String conversationId) {
        if (respuesta == null || respuesta.getResult() == null) {
            throw new IllegalStateException("El modelo no devolvió ninguna respuesta para la tarea " + tarea);
        }
        String modelo = respuesta.getMetadata() != null && StringUtils.hasText(respuesta.getMetadata().getModel())
                ? respuesta.getMetadata().getModel()
                : tarea.name();

        return ChatResponseDTO.builder()
                .respuesta(respuesta.getResult().getOutput().getText())
                .modeloUsado(modelo)
                .conversationId(conversationId)
                .build();
    }
}
