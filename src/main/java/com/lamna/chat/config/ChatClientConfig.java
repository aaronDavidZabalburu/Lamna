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
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.util.Assert;
import reactor.core.publisher.Flux;

@Slf4j
@Configuration
public class ChatClientConfig {

    private static final String PROMPT_ASESOR = "asesor";

    @Bean(name = "geminiResilientChatModel")
    @Profile({"gemini", "prod"})
    public ChatModel geminiResilientChatModel(
            @Value("${spring.ai.google.genai.api-key:${GEMINI_API_KEY:${Gemini_API_KEY:}}}") String apiKey,
            @Value("${spring.ai.google.genai.chat.options.model:gemini-2.5-flash}") String modelo
    ) {
        String cleanKey = apiKey != null ? apiKey.trim() : "";
        Assert.hasText(cleanKey,
                "El perfil 'gemini'/'prod' está activo pero GEMINI_API_KEY no está definida. "
                        + "Define la variable de entorno o desactiva el perfil.");

        log.info("Registrando ChatModel resiliente 'geminiResilientChatModel' sobre Google GenAI (modelo: {})", modelo);

        GoogleGenAiChatOptions options = GoogleGenAiChatOptions.builder().model(modelo).build();

        GoogleGenAiChatModel standardModel = GoogleGenAiChatModel.builder()
                .genAiClient(Client.builder().apiKey(cleanKey).vertexAI(false).build())
                .defaultOptions(options)
                .build();

        GoogleGenAiChatModel vertexExpressModel = GoogleGenAiChatModel.builder()
                .genAiClient(Client.builder().apiKey(cleanKey).vertexAI(true).build())
                .defaultOptions(options)
                .build();

        return new ChatModel() {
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
    }

    @Bean(name = "chatClientSimple")
    @ConditionalOnBean(OllamaChatModel.class)
    @ConditionalOnProperty(name = "lamna.ia.ollama.enabled", havingValue = "true", matchIfMissing = true)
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
    @Profile({"gemini", "prod"})
    public ChatClient chatClientGemini(
            @Qualifier("geminiResilientChatModel") ChatModel geminiResilientChatModel,
            AsesorProperties asesor,
            ChatMemory chatMemory
    ) {
        log.info("Registrando ChatClient 'chatClientGemini' sobre Google GenAI (con memoria de conversación)");
        return ChatClient.builder(geminiResilientChatModel)
                .defaultSystem(systemPromptAsesor(asesor))
                .defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())
                .build();
    }

    @Bean(name = "chatClientStatelessOllama")
    @ConditionalOnBean(OllamaChatModel.class)
    @ConditionalOnProperty(name = "lamna.ia.ollama.enabled", havingValue = "true", matchIfMissing = true)
    public ChatClient chatClientStatelessOllama(OllamaChatModel ollamaChatModel) {
        log.info("Registrando ChatClient stateless 'chatClientStatelessOllama' sobre Ollama");
        return ChatClient.builder(ollamaChatModel).build();
    }

    @Bean(name = "chatClientStatelessGemini")
    @Profile({"gemini", "prod"})
    public ChatClient chatClientStatelessGemini(
            @Qualifier("geminiResilientChatModel") ChatModel geminiResilientChatModel
    ) {
        log.info("Registrando ChatClient stateless 'chatClientStatelessGemini' sobre Google GenAI");
        return ChatClient.builder(geminiResilientChatModel).build();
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
