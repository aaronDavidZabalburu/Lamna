package com.lamna.api.v1.dto;

import com.lamna.finance.entity.TipoTransaccion;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record TransactionResponse(
        UUID id,
        String concept,
        BigDecimal amount,
        TipoTransaccion type,
        String category,
        LocalDateTime date,
        UUID accountId,
        String accountName,
        String accountBankCode,
        UUID transferGroupId
) {
}
