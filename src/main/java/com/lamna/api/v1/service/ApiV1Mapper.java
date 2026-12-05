package com.lamna.api.v1.service;

import com.lamna.api.v1.dto.AccountResponse;
import com.lamna.api.v1.dto.CategoryItemResponse;
import com.lamna.api.v1.dto.TransactionResponse;
import com.lamna.finance.bank.BankCatalog;
import com.lamna.finance.bank.BankInfo;
import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.mapper.TransaccionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class ApiV1Mapper {

    private final BankCatalog bankCatalog;

    public AccountResponse toAccountResponse(CuentaResponseDTO dto) {
        BankInfo bank = bankCatalog.findByCode(dto.bankCode()).orElse(null);
        return new AccountResponse(
                dto.id(),
                dto.nombre(),
                dto.tipo(),
                scaleMoney(dto.saldo()),
                dto.bankCode(),
                bank,
                dto.usuarioId(),
                dto.usuarioNombre(),
                dto.codigoInvitacion(),
                dto.esPropietario(),
                dto.participantes() != null ? dto.participantes() : List.of()
        );
    }

    public TransactionResponse toTransactionResponse(Transaccion entity) {
        UUID accountId = entity.getCuenta() != null ? entity.getCuenta().getId() : null;
        String accountName = entity.getCuenta() != null ? entity.getCuenta().getNombre() : null;
        String accountBankCode = entity.getCuenta() != null ? entity.getCuenta().getBankCode() : null;

        return new TransactionResponse(
                entity.getId(),
                entity.getConcepto(),
                scaleMoney(entity.getImporte()),
                entity.getTipo(),
                TransaccionMapper.normalizarCategoria(entity.getCategoria()),
                entity.getFecha(),
                accountId,
                accountName,
                accountBankCode,
                entity.getTransferenciaGrupoId()
        );
    }

    public TransactionResponse toTransactionResponse(TransaccionResponseDTO dto, Map<UUID, String> bankCodesByAccountId) {
        String bankCode = dto.cuentaId() != null && bankCodesByAccountId != null
                ? bankCodesByAccountId.get(dto.cuentaId())
                : null;

        return new TransactionResponse(
                dto.id(),
                dto.concepto(),
                scaleMoney(dto.importe()),
                dto.tipo(),
                dto.categoria(),
                dto.fecha(),
                dto.cuentaId(),
                dto.cuentaNombre(),
                bankCode,
                dto.transferenciaGrupoId()
        );
    }

    public CategoryItemResponse toCategoryItemResponse(CategoriaResponseDTO dto) {
        return new CategoryItemResponse(
                dto.id(),
                dto.clave(),
                dto.nombre(),
                dto.icono(),
                dto.colorHex(),
                dto.sistema()
        );
    }

    public static BigDecimal scaleMoney(BigDecimal amount) {
        return amount != null
                ? amount.setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    }
}
