package com.lamna.chat.routing;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;
import java.util.Optional;

/**
 * Strategy: cada {@link TaskType} se resuelve a un {@link ChatClient} concreto.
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

    private final Map<TaskType, ChatClient> clientes = new EnumMap<>(TaskType.class);

    @PostConstruct
    void registrarClientes() {
        clientes.put(TaskType.CHAT_SIMPLE, chatClientSimple);
        clientes.put(TaskType.CATEGORIZAR_GASTO, chatClientSimple);

        chatClientGemini.ifPresentOrElse(
                gemini -> clientes.put(TaskType.ASESOR_FINANCIERO, gemini),
                () -> log.warn("Gemini no disponible: la tarea {} quedará sin proveedor", TaskType.ASESOR_FINANCIERO)
        );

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

    public Map<TaskType, ChatClient> getClientesRegistrados() {
        return Collections.unmodifiableMap(clientes);
    }
}
