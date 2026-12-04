package com.lamna.chat.routing;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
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
 * Gemini es opcional: solo existe cuando el perfil 'gemini' está activo.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ModelRouter {

    @Qualifier("chatClientSimple")
    private final ChatClient chatClientSimple;

    @Qualifier("chatClientGemini")
    private final Optional<ChatClient> chatClientGemini;

    @Qualifier("chatClientStatelessOllama")
    private final ChatClient chatClientStatelessOllama;

    @Qualifier("chatClientStatelessGemini")
    private final Optional<ChatClient> chatClientStatelessGemini;

    private final Map<TaskType, ChatClient> clientes = new EnumMap<>(TaskType.class);

    @PostConstruct
    void registrarClientes() {
        clientes.put(TaskType.CHAT_SIMPLE, chatClientSimple);
        clientes.put(TaskType.CATEGORIZAR_GASTO, chatClientStatelessOllama);

        chatClientGemini.ifPresentOrElse(
                gemini -> clientes.put(TaskType.ASESOR_FINANCIERO, gemini),
                () -> log.warn("Gemini no disponible: la tarea {} quedará sin proveedor", TaskType.ASESOR_FINANCIERO)
        );

        chatClientStatelessGemini.ifPresentOrElse(
                gemini -> clientes.put(TaskType.ANALIZAR_DOCUMENTO, gemini),
                () -> log.warn("Gemini no disponible: la tarea {} quedará sin proveedor", TaskType.ANALIZAR_DOCUMENTO)
        );

        if (chatClientStatelessGemini.isPresent()) {
            log.info("Fallback stateless de Gemini habilitado para {}", TaskType.CATEGORIZAR_GASTO);
        } else {
            log.info("Fallback stateless de Gemini no disponible para {} (solo Ollama)", TaskType.CATEGORIZAR_GASTO);
        }

        log.info("ModelRouter inicializado. Tareas registradas: {}", clientes.keySet());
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
        List<ChatClient> cadena = switch (tarea) {
            case CATEGORIZAR_GASTO -> {
                List<ChatClient> candidatos = new ArrayList<>();
                candidatos.add(chatClientStatelessOllama);
                chatClientStatelessGemini.ifPresent(candidatos::add);
                yield List.copyOf(candidatos);
            }
            case CHAT_SIMPLE -> List.of(chatClientSimple);
            case ASESOR_FINANCIERO -> chatClientGemini.map(List::of).orElseGet(List::of);
            case ANALIZAR_DOCUMENTO -> chatClientStatelessGemini.map(List::of).orElseGet(List::of);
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
}
