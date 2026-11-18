package com.lamna.chat.config;

import com.google.genai.Client;
import com.lamna.shared.AsesorProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.google.genai.GoogleGenAiChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.util.Assert;
import reactor.core.publisher.Flux;

@Slf4j
@Configuration
public class ChatClientConfig {

    private static final String PROMPT_ASESOR = "asesor";

    @Bean(name = "chatClientSimple")
    public ChatClient chatClientSimple(
            OllamaChatModel ollamaChatModel,
            AsesorProperties asesor,
            ChatMemory chatMemory
    ) {
        log.info("Registrando ChatClient 'chatClientSimple' sobre Ollama (con memoria de conversación)");
        return ChatClient.builder(ollamaChatModel)
                .defaultSystem(systemPromptAsesor(asesor))
                .defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())
                .build();
    }

    @Bean(name = "chatClientGemini")
    @Profile("gemini")
    public ChatClient chatClientGemini(
            @Value("${spring.ai.google.genai.api-key:${Gemini_API_Key_PRO:${GEMINI_API_KEY:}}}") String apiKey,
            @Value("${spring.ai.google.genai.chat.options.model:gemini-2.5-flash}") String modelo,
            AsesorProperties asesor,
            ChatMemory chatMemory
    ) {
        String cleanKey = apiKey != null ? apiKey.trim() : "";
        Assert.hasText(cleanKey,
                "El perfil 'gemini' está activo pero GEMINI_API_KEY / Gemini_API_Key_PRO no está definida. "
                        + "Define la variable de entorno o desactiva el perfil.");

        log.info("Registrando ChatClient 'chatClientGemini' sobre Google GenAI (modelo: {}, con memoria de conversación)", modelo);

        GoogleGenAiChatOptions options = GoogleGenAiChatOptions.builder().model(modelo).build();

        GoogleGenAiChatModel standardModel = GoogleGenAiChatModel.builder()
                .genAiClient(Client.builder().apiKey(cleanKey).vertexAI(false).build())
                .defaultOptions(options)
                .build();

        GoogleGenAiChatModel vertexExpressModel = GoogleGenAiChatModel.builder()
                .genAiClient(Client.builder().apiKey(cleanKey).vertexAI(true).build())
                .defaultOptions(options)
                .build();

        ChatModel resilientGeminiModel = new ChatModel() {
            @Override
            public ChatResponse call(Prompt prompt) {
                try {
                    return standardModel.call(prompt);
                } catch (Exception exStandard) {
                    log.debug("Fallo en endpoint estándar de Gemini ({}), reintentando vía Vertex AI Express...",
                            causaRaiz(exStandard).getMessage());
                    return vertexExpressModel.call(prompt);
                }
            }

            @Override
            public Flux<ChatResponse> stream(Prompt prompt) {
                return standardModel.stream(prompt)
                        .onErrorResume(exStandard -> {
                            log.debug("Fallo en stream estándar de Gemini ({}), reintentando vía Vertex AI Express...",
                                    causaRaiz(exStandard).getMessage());
                            return vertexExpressModel.stream(prompt);
                        });
            }
        };

        return ChatClient.builder(resilientGeminiModel)
                .defaultSystem(systemPromptAsesor(asesor))
                .defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())
                .build();
    }

    private String systemPromptAsesor(AsesorProperties asesor) {
        String prompt = asesor.systemPrompts().get(PROMPT_ASESOR);
        Assert.hasText(prompt, "Falta el system prompt 'lamna.asesor.system-prompts.asesor' en la configuración");
        return prompt;
    }

    private static Throwable causaRaiz(Throwable t) {
        Throwable result = t;
        while (result.getCause() != null && result.getCause() != result) {
            result = result.getCause();
        }
        return result;
    }
}
