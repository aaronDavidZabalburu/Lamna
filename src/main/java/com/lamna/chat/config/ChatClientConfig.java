package com.lamna.chat.config;

import com.google.genai.Client;
import com.lamna.shared.AsesorProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.google.genai.GoogleGenAiChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.util.Assert;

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
            @Value("${spring.ai.google.genai.api-key:}") String apiKey,
            @Value("${spring.ai.google.genai.chat.options.model}") String modelo,
            AsesorProperties asesor,
            ChatMemory chatMemory
    ) {
        Assert.hasText(apiKey,
                "El perfil 'gemini' está activo pero GEMINI_API_KEY no está definida. "
                        + "Define la variable de entorno o desactiva el perfil.");

        log.info("Registrando ChatClient 'chatClientGemini' sobre Google GenAI (modelo: {}, con memoria de conversación)", modelo);

        GoogleGenAiChatModel geminiChatModel = GoogleGenAiChatModel.builder()
                .genAiClient(Client.builder().apiKey(apiKey).build())
                .defaultOptions(GoogleGenAiChatOptions.builder().model(modelo).build())
                .build();

        return ChatClient.builder(geminiChatModel)
                .defaultSystem(systemPromptAsesor(asesor))
                .defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())
                .build();
    }

    private String systemPromptAsesor(AsesorProperties asesor) {
        String prompt = asesor.systemPrompts().get(PROMPT_ASESOR);
        Assert.hasText(prompt, "Falta el system prompt 'lamna.asesor.system-prompts.asesor' en la configuración");
        return prompt;
    }
}
