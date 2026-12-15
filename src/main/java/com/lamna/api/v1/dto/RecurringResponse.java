package com.lamna.api.v1.dto;

import com.lamna.finance.dto.TransaccionProgramadaResponseDTO;
import com.lamna.finance.entity.FrecuenciaProgramada;
import com.lamna.finance.entity.TipoTransaccion;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record RecurringResponse(
        UUID id,
        String concept,
        BigDecimal amount,
        TipoTransaccion type,
        String category,
        FrecuenciaProgramada frequency,
        Integer dayOfExecution,
        Integer monthOfExecution,
        LocalDate nextExecution,
        LocalDate lastExecution,
        boolean active,
        String lastError,
        UUID accountId,
        String accountName
) {

    public static RecurringResponse from(TransaccionProgramadaResponseDTO dto) {
        return new RecurringResponse(
                dto.id(),
                dto.concepto(),
                dto.importe(),
                dto.tipo(),
                dto.categoria(),
                dto.frecuencia(),
                dto.diaEjecucion(),
                dto.mesEjecucion(),
                dto.proximaEjecucion(),
                dto.ultimaEjecucion(),
                dto.activa(),
                dto.ultimoError(),
                dto.cuentaId(),
                dto.cuentaNombre()
        );
    }
}
