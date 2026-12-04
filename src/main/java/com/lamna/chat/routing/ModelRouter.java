package com.lamna.chat.routing;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Strategy: cada {@link TaskType} se resuelve a un {@link ChatClient} concreto
 * o a una cadena ordenada de clientes con respaldo (fallback).
 * Si {@code lamna.ia.ollama.enabled=false} o los clientes de Ollama no están presentes,
 * todas las tareas se enrutan automáticamente a Gemini sin intentar conectar a Ollama.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ModelRouter {

    @Qualifier("chatClientSimple")
    private final Optional<ChatClient> chatClientSimple;

    @Qualifier("chatClientGemini")
    private final Optional<ChatClient> chatClientGemini;

    @Qualifier("chatClientStatelessOllama")
    private final Optional<ChatClient> chatClientStatelessOllama;

    @Qualifier("chatClientStatelessGemini")
    private final Optional<ChatClient> chatClientStatelessGemini;

    @Value("${lamna.ia.ollama.enabled:true}")
    private final boolean ollamaEnabled;

    private final Map<TaskType, ChatClient> clientes = new EnumMap<>(TaskType.class);

    @PostConstruct
    void registrarClientes() {
        Optional<ChatClient> ollamaSimple = ollamaSimpleActivo();
        Optional<ChatClient> ollamaStateless = ollamaStatelessActivo();
        Optional<ChatClient> gemini = geminiActivo();
        Optional<ChatClient> geminiStateless = geminiStatelessActivo();

        if (!ollamaEnabled) {
            log.info("Ollama deshabilitado (lamna.ia.ollama.enabled=false): enrutando todas las tareas a Gemini");
        }

        ollamaSimple.or(() -> gemini).or(() -> geminiStateless).ifPresentOrElse(
                cliente -> clientes.put(TaskType.CHAT_SIMPLE, cliente),
                () -> log.warn("Sin proveedor disponible para la tarea {}", TaskType.CHAT_SIMPLE)
        );

        ollamaStateless.or(() -> geminiStateless).or(() -> gemini).ifPresentOrElse(
                cliente -> clientes.put(TaskType.CATEGORIZAR_GASTO, cliente),
                () -> log.warn("Sin proveedor disponible para la tarea {}", TaskType.CATEGORIZAR_GASTO)
        );

        gemini.or(() -> geminiStateless).ifPresentOrElse(
                cliente -> clientes.put(TaskType.ASESOR_FINANCIERO, cliente),
                () -> log.warn("Gemini no disponible: la tarea {} quedará sin proveedor", TaskType.ASESOR_FINANCIERO)
        );

        geminiStateless.or(() -> gemini).ifPresentOrElse(
                cliente -> clientes.put(TaskType.ANALIZAR_DOCUMENTO, cliente),
                () -> log.warn("Gemini no disponible: la tarea {} quedará sin proveedor", TaskType.ANALIZAR_DOCUMENTO)
        );

        if (ollamaStateless.isPresent() && geminiStateless.isPresent()) {
            log.info("Fallback stateless de Gemini habilitado para {}", TaskType.CATEGORIZAR_GASTO);
        } else if (ollamaStateless.isPresent()) {
            log.info("Fallback stateless de Gemini no disponible para {} (solo Ollama)", TaskType.CATEGORIZAR_GASTO);
        } else if (geminiStateless.isPresent() || gemini.isPresent()) {
            log.info("Modo solo Gemini activo para {}", TaskType.CATEGORIZAR_GASTO);
        }

        log.info("ModelRouter inicializado (ollamaEnabled={}). Tareas registradas: {}", ollamaEnabled, clientes.keySet());
    }

    public ChatClient getCliente(TaskType tarea) {
        ChatClient cliente = clientes.get(tarea);
        if (cliente == null) {
            throw new ProveedorNoDisponibleException(tarea);
        }
        log.debug("Tarea {} enrutada a su ChatClient", tarea);
        return cliente;
    }

    public List<ChatClient> getClientesConFallback(TaskType tarea) {
        Optional<ChatClient> ollamaSimple = ollamaSimpleActivo();
        Optional<ChatClient> ollamaStateless = ollamaStatelessActivo();
        Optional<ChatClient> gemini = geminiActivo();
        Optional<ChatClient> geminiStateless = geminiStatelessActivo();

        List<ChatClient> cadena = switch (tarea) {
            case CATEGORIZAR_GASTO -> {
                List<ChatClient> candidatos = new ArrayList<>();
                ollamaStateless.ifPresent(candidatos::add);
                geminiStateless.or(() -> gemini).ifPresent(candidatos::add);
                yield List.copyOf(candidatos);
            }
            case CHAT_SIMPLE -> ollamaSimple.or(() -> gemini).or(() -> geminiStateless)
                    .map(List::of)
                    .orElseGet(List::of);
            case ASESOR_FINANCIERO -> gemini.or(() -> geminiStateless)
                    .map(List::of)
                    .orElseGet(List::of);
            case ANALIZAR_DOCUMENTO -> geminiStateless.or(() -> gemini)
                    .map(List::of)
                    .orElseGet(List::of);
        };

        if (cadena.isEmpty()) {
            throw new ProveedorNoDisponibleException(tarea);
        }

        log.debug("Tarea {} resuelta con {} proveedor(es) en la cadena de fallback", tarea, cadena.size());
        return cadena;
    }

    public Map<TaskType, ChatClient> getClientesRegistrados() {
        return Collections.unmodifiableMap(clientes);
    }

    private Optional<ChatClient> ollamaSimpleActivo() {
        return ollamaEnabled && chatClientSimple != null ? chatClientSimple : Optional.empty();
    }

    private Optional<ChatClient> ollamaStatelessActivo() {
        return ollamaEnabled && chatClientStatelessOllama != null ? chatClientStatelessOllama : Optional.empty();
    }

    private Optional<ChatClient> geminiActivo() {
        return chatClientGemini != null ? chatClientGemini : Optional.empty();
    }

    private Optional<ChatClient> geminiStatelessActivo() {
        return chatClientStatelessGemini != null ? chatClientStatelessGemini : Optional.empty();
    }
}
