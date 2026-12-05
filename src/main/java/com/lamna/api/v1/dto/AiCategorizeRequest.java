package com.lamna.api.v1.dto;

import com.lamna.finance.entity.TipoTransaccion;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AiCategorizeRequest(
        @NotBlank(message = "El concepto es obligatorio")
        @Size(max = 255, message = "El concepto no puede superar los 255 caracteres")
        String concept,

        TipoTransaccion type
) {
}
