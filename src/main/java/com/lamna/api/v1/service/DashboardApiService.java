package com.lamna.api.v1.service;

import com.lamna.api.v1.dto.AccountResponse;
import com.lamna.api.v1.dto.DashboardResponse;
import com.lamna.api.v1.dto.TransactionResponse;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.projection.TipoTotalProjection;
import com.lamna.finance.service.CuentaService;
import com.lamna.finance.service.TransaccionProgramadaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class DashboardApiService {

    private static final int RECENT_TRANSACTIONS_LIMIT = 5;
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final CuentaService cuentaService;
    private final TransaccionRepository transaccionRepository;
    private final TransaccionProgramadaService transaccionProgramadaService;
    private final ApiV1Mapper mapper;

    public DashboardResponse getDashboard(UUID usuarioId) {
        log.debug("Generando payload de dashboard v1 para usuario {}", usuarioId);

        // Materializa reglas programadas vencidas antes de calcular totales (usa REQUIRES_NEW internamente)
        transaccionProgramadaService.procesarPendientesDeUsuario(usuarioId);

        List<AccountResponse> accounts = cuentaService.listarCuentasPorUsuario(usuarioId).stream()
                .map(mapper::toAccountResponse)
                .toList();

        BigDecimal totalBalance = ApiV1Mapper.scaleMoney(
                accounts.stream()
                        .map(AccountResponse::balance)
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
        );

        YearMonth currentMonth = YearMonth.now();
        YearMonth previousMonth = currentMonth.minusMonths(1);

        LocalDateTime currentStart = currentMonth.atDay(1).atStartOfDay();
        LocalDateTime currentEnd = currentMonth.plusMonths(1).atDay(1).atStartOfDay();
        LocalDateTime prevStart = previousMonth.atDay(1).atStartOfDay();
        LocalDateTime prevEnd = currentStart;

        Map<TipoTransaccion, BigDecimal> currentTotals = sumByType(usuarioId, currentStart, currentEnd);
        Map<TipoTransaccion, BigDecimal> previousTotals = sumByType(usuarioId, prevStart, prevEnd);

        BigDecimal monthlyIncome = ApiV1Mapper.scaleMoney(currentTotals.get(TipoTransaccion.INGRESO));
        BigDecimal monthlyExpenses = ApiV1Mapper.scaleMoney(currentTotals.get(TipoTransaccion.GASTO));
        BigDecimal monthlyNet = ApiV1Mapper.scaleMoney(monthlyIncome.subtract(monthlyExpenses));

        BigDecimal prevIncome = ApiV1Mapper.scaleMoney(previousTotals.get(TipoTransaccion.INGRESO));
        BigDecimal prevExpenses = ApiV1Mapper.scaleMoney(previousTotals.get(TipoTransaccion.GASTO));
        BigDecimal prevNet = ApiV1Mapper.scaleMoney(prevIncome.subtract(prevExpenses));

        double balanceVariationPercent = calculateVariationPercent(monthlyNet, prevNet);
        double incomeVariationPercent = calculateVariationPercent(monthlyIncome, prevIncome);
        double expensesVariationPercent = calculateVariationPercent(monthlyExpenses, prevExpenses);

        List<TransactionResponse> recentTransactions = transaccionRepository
                .findRecientesByUsuarioId(usuarioId, PageRequest.of(0, RECENT_TRANSACTIONS_LIMIT))
                .stream()
                .map(mapper::toTransactionResponse)
                .toList();

        return new DashboardResponse(
                totalBalance,
                monthlyIncome,
                monthlyExpenses,
                monthlyNet,
                balanceVariationPercent,
                incomeVariationPercent,
                expensesVariationPercent,
                accounts,
                recentTransactions
        );
    }

    private Map<TipoTransaccion, BigDecimal> sumByType(UUID usuarioId, LocalDateTime from, LocalDateTime to) {
        Map<TipoTransaccion, BigDecimal> result = new EnumMap<>(TipoTransaccion.class);
        List<TipoTotalProjection> projections = transaccionRepository.sumarPorTipo(usuarioId, from, to, null, null);
        for (TipoTotalProjection p : projections) {
            if (p.getTipo() != null && p.getTotal() != null) {
                result.put(p.getTipo(), p.getTotal());
            }
        }
        return result;
    }

    static double calculateVariationPercent(BigDecimal current, BigDecimal previous) {
        if (previous.compareTo(BigDecimal.ZERO) == 0) {
            int cmp = current.compareTo(BigDecimal.ZERO);
            if (cmp == 0) {
                return 0.0;
            }
            return cmp > 0 ? 100.0 : -100.0;
        }
        return current.subtract(previous)
                .multiply(HUNDRED)
                .divide(previous.abs(), 1, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
