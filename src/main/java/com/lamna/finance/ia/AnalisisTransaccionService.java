package com.lamna.finance.ia;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class AnalisisTransaccionService {

    private static final String SYSTEM_PROMPT_CATEGORIZADOR = """
            Eres un categorizador financiero experto.
            Analiza el concepto de la transacción y clasifícalo exclusivamente en una de estas opciones:
            SUPERMERCADO, RESTAURANTES, OCIO, HOGAR, OTROS.
            Indica un nivel de confianza entre 0.0 y 1.0 y una breve justificación en español.
            """;

    @Qualifier("chatClientGemini")
    private final ChatClient chatClient;

    public CategorizacionDTO categorizar(String concepto) {
        log.info("Categorizando transacción con IA para el concepto: '{}'", concepto);

        CategorizacionDTO resultado = chatClient.prompt()
                .system(SYSTEM_PROMPT_CATEGORIZADOR)
                .user(concepto)
                .call()
                .entity(CategorizacionDTO.class);

        log.info("Resultado de categorización para '{}': categoria={}, confianza={}",
                concepto,
                resultado != null ? resultado.categoria() : "null",
                resultado != null ? resultado.nivelConfianza() : 0.0);

        return resultado;
    }
}
