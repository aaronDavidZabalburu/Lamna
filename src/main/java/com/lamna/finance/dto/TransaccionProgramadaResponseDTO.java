package com.lamna.finance.dto;

import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.FrecuenciaProgramada;
import com.lamna.finance.entity.TipoTransaccion;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Builder
public record TransaccionProgramadaResponseDTO(
        UUID id,
        String concepto,
        BigDecimal importe,
        TipoTransaccion tipo,
        CategoriaTransaccion categoria,
        FrecuenciaProgramada frecuencia,
        Integer diaEjecucion,
        Integer mesEjecucion,
        LocalDate proximaEjecucion,
        LocalDate ultimaEjecucion,
        boolean activa,
        String ultimoError,
        UUID cuentaId,
        String cuentaNombre
) {
}
