package com.lamna.chat.config;

import com.lamna.shared.AsesorProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import lombok.Builder;

import java.util.List;

/**
 * Vista pública del asesor. Expone solo metadatos: el system prompt
 * no se incluye nunca para no filtrar las instrucciones del modelo.
 */
@Builder
public record AsesorInfoDTO(
        @NotBlank
        String nombre,

        @NotBlank
        String idioma,

        @Positive
        int longitudMaximaPalabras,

        @NotEmpty
        List<String> temasPermitidos
) {

    public static AsesorInfoDTO from(AsesorProperties asesor) {
        return AsesorInfoDTO.builder()
                .nombre(asesor.nombre())
                .idioma(asesor.idioma())
                .longitudMaximaPalabras(asesor.longitudMaximaPalabras())
                .temasPermitidos(List.copyOf(asesor.temasPermitidos()))
                .build();
    }
}
