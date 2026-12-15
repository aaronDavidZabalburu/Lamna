package com.lamna.api.v1.service;

import com.lamna.api.v1.dto.CreateTransactionRequest;
import com.lamna.api.v1.dto.CreateTransferRequest;
import com.lamna.api.v1.dto.PagedResponse;
import com.lamna.api.v1.dto.TransactionResponse;
import com.lamna.api.v1.dto.UpdateTransactionRequest;
import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.CrearTransferenciaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.service.CuentaService;
import com.lamna.finance.service.TransaccionProgramadaService;
import com.lamna.finance.service.TransaccionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TransactionApiService {

    private final TransaccionRepository transaccionRepository;
    private final TransaccionService transaccionService;
    private final TransaccionProgramadaService transaccionProgramadaService;
    private final CuentaService cuentaService;
    private final ApiV1Mapper mapper;

    public PagedResponse<TransactionResponse> listTransactions(
            UUID usuarioId,
            TipoTransaccion type,
            UUID accountId,
            String category,
            String search,
            LocalDate from,
            LocalDate to,
            int page,
            int size
    ) {
        if (accountId != null && !cuentaService.usuarioTieneAcceso(accountId, usuarioId)) {
            log.warn("Acceso denegado (IDOR): usuario {} intentó filtrar transacciones de cuenta ajena {}",
                    usuarioId, accountId);
            throw new CuentaNoEncontradaException(accountId);
        }

        if (from != null && to != null && from.isAfter(to)) {
            throw new FechaTransaccionInvalidaException("La fecha 'from' no puede ser posterior a la fecha 'to'");
        }

        transaccionProgramadaService.procesarPendientesDeUsuario(usuarioId);

        String normalizedCategory = StringUtils.hasText(category)
                ? category.trim().toUpperCase(Locale.ROOT)
                : null;
        String normalizedSearch = StringUtils.hasText(search) ? search.trim() : null;
        LocalDateTime fromDateTime = from != null ? from.atStartOfDay() : null;
        LocalDateTime toDateTime = to != null ? to.plusDays(1).atStartOfDay() : null;

        Page<Transaccion> pageResult = transaccionRepository.findPaginadasFiltradas(
                usuarioId,
                type,
                accountId,
                normalizedCategory,
                normalizedSearch,
                fromDateTime,
                toDateTime,
                PageRequest.of(page, size)
        );

        return PagedResponse.from(pageResult, mapper::toTransactionResponse);
    }

    @Transactional(readOnly = true)
    public TransactionResponse getTransaction(UUID usuarioId, UUID transactionId) {
        Transaccion transaccion = transaccionRepository.findByIdWithCuenta(transactionId)
                .orElseThrow(() -> new TransaccionNoEncontradaException(transactionId));

        if (!hasAccess(transaccion.getCuenta(), usuarioId)) {
            log.warn("Acceso denegado (IDOR): usuario {} intentó consultar la transacción ajena {}",
                    usuarioId, transactionId);
            throw new TransaccionNoEncontradaException(transactionId);
        }

        return mapper.toTransactionResponse(transaccion);
    }

    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse createTransaction(UUID usuarioId, CreateTransactionRequest request) {
        if (!cuentaService.usuarioTieneAcceso(request.accountId(), usuarioId)) {
            log.warn("Acceso denegado (IDOR): usuario {} intentó crear transacción en cuenta ajena {}",
                    usuarioId, request.accountId());
            throw new CuentaNoEncontradaException(request.accountId());
        }

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(request.accountId())
                .concepto(request.concept().trim())
                .importe(request.amount())
                .tipo(request.type())
                .categoria(request.category())
                .fecha(request.date())
                .build();

        TransaccionResponseDTO created = transaccionService.crearTransaccion(dto);
        return mapper.toTransactionResponse(created, bankCodeMap(usuarioId));
    }

    /** Igual que createTransaction pero sin control de saldo: extractos. */
    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse createImportedTransaction(UUID usuarioId, CreateTransactionRequest request) {
        if (!cuentaService.usuarioTieneAcceso(request.accountId(), usuarioId)) {
            log.warn("Acceso denegado (IDOR): usuario {} intentó importar en cuenta ajena {}",
                    usuarioId, request.accountId());
            throw new CuentaNoEncontradaException(request.accountId());
        }

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(request.accountId())
                .concepto(request.concept().trim())
                .importe(request.amount())
                .tipo(request.type())
                .categoria(request.category())
                .fecha(request.date())
                .build();

        TransaccionResponseDTO created = transaccionService.crearTransaccionImportada(dto);
        return mapper.toTransactionResponse(created, bankCodeMap(usuarioId));
    }

    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse updateTransaction(UUID usuarioId, UUID transactionId, UpdateTransactionRequest request) {
        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(request.accountId())
                .concepto(request.concept().trim())
                .importe(request.amount())
                .tipo(request.type())
                .categoria(request.category())
                .fecha(request.date())
                .build();

        TransaccionResponseDTO updated = transaccionService.actualizarTransaccionDeUsuario(transactionId, usuarioId, dto);
        return mapper.toTransactionResponse(updated, bankCodeMap(usuarioId));
    }

    @Transactional(rollbackFor = Exception.class)
    public void deleteTransaction(UUID usuarioId, UUID transactionId) {
        transaccionService.eliminarTransaccionDeUsuario(transactionId, usuarioId);
    }

    @Transactional(rollbackFor = Exception.class)
    public List<TransactionResponse> createTransfer(UUID usuarioId, CreateTransferRequest request) {
        CrearTransferenciaDTO dto = CrearTransferenciaDTO.builder()
                .cuentaOrigenId(request.sourceAccountId())
                .cuentaDestinoId(request.targetAccountId())
                .importe(request.amount())
                .concepto(request.concept())
                .fecha(request.date())
                .build();

        List<TransaccionResponseDTO> legs = transaccionService.crearTransferencia(usuarioId, dto);
        Map<UUID, String> bankCodes = bankCodeMap(usuarioId);
        return legs.stream()
                .map(tx -> mapper.toTransactionResponse(tx, bankCodes))
                .toList();
    }

    private Map<UUID, String> bankCodeMap(UUID usuarioId) {
        Map<UUID, String> map = new HashMap<>();
        for (CuentaResponseDTO c : cuentaService.listarCuentasPorUsuario(usuarioId)) {
            if (c.id() != null && c.bankCode() != null) {
                map.put(c.id(), c.bankCode());
            }
        }
        return map;
    }

    private static boolean hasAccess(Cuenta cuenta, UUID usuarioId) {
        if (cuenta == null || usuarioId == null) {
            return false;
        }
        boolean isOwner = cuenta.getUsuario() != null && usuarioId.equals(cuenta.getUsuario().getId());
        boolean isMember = cuenta.getMiembros() != null
                && cuenta.getMiembros().stream().anyMatch(m -> m != null && usuarioId.equals(m.getId()));
        return isOwner || isMember;
    }
}
