package com.lamna.api.v1.dto;

import com.lamna.finance.entity.TipoTransaccion;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AiDocumentExtraction(
        boolean financialDocument,
        String concept,
        BigDecimal amount,
        TipoTransaccion type,
        String category,
        LocalDate detectedDate,
        double confidence,
        String reason
) {
}
