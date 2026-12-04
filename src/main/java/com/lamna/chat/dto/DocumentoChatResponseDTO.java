package com.lamna.chat.dto;

import com.lamna.finance.ia.DocumentoExtraccionDTO;
import lombok.Builder;

@Builder
public record DocumentoChatResponseDTO(
        String conversationId,
        String nombreArchivo,
        DocumentoExtraccionDTO extraccion
) {
}
