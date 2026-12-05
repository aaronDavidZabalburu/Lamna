package com.lamna.api.v1.dto;

import com.lamna.finance.bank.BankInfo;
import com.lamna.finance.entity.TipoCuenta;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record AccountResponse(
        UUID id,
        String name,
        TipoCuenta type,
        BigDecimal balance,
        String bankCode,
        BankInfo bank,
        UUID ownerId,
        String ownerName,
        String invitationCode,
        boolean owner,
        List<String> participants
) {
}
