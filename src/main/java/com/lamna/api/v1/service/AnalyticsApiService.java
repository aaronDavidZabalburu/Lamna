package com.lamna.api.v1.service;

import com.lamna.api.v1.dto.AnalyticsPeriod;
import com.lamna.api.v1.dto.AnalyticsResponse;
import com.lamna.api.v1.dto.CategoryBreakdownItem;
import com.lamna.api.v1.dto.TimelinePoint;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.projection.CategoriaTotalProjection;
import com.lamna.finance.repository.projection.TipoTotalProjection;
import com.lamna.finance.service.TransaccionProgramadaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Month;
import java.time.YearMonth;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AnalyticsApiService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private final CuentaRepository cuentaRepository;
    private final TransaccionRepository transaccionRepository;
    private final TransaccionProgramadaService transaccionProgramadaService;

    public AnalyticsResponse getAnalytics(
            UUID usuarioId,
            AnalyticsPeriod period,
            LocalDate referenceDate,
            UUID accountId
    ) {
        if (accountId != null && !cuentaRepository.tieneAccesoUsuario(accountId, usuarioId)) {
            log.warn("Acceso denegado (IDOR): usuario {} solicitó analítica de cuenta ajena {}",
                    usuarioId, accountId);
            throw new CuentaNoEncontradaException(accountId);
        }

        transaccionProgramadaService.procesarPendientesDeUsuario(usuarioId);

        AnalyticsPeriod effectivePeriod = period != null ? period : AnalyticsPeriod.MONTH;
        LocalDate ref = referenceDate != null ? referenceDate : LocalDate.now();
        DateRange range = computeRange(effectivePeriod, ref);

        log.debug("Calculando analítica v1 para usuario {} | period={}, range=[{}, {}), accountId={}",
                usuarioId, effectivePeriod.value(), range.from(), range.to(), accountId);

        List<TipoTotalProjection> typeTotals = transaccionRepository.sumarPorTipo(
                usuarioId, range.from(), range.to(), accountId, null);

        Map<TipoTransaccion, BigDecimal> totalsByType = new EnumMap<>(TipoTransaccion.class);
        for (TipoTotalProjection p : typeTotals) {
            if (p.getTipo() != null && p.getTotal() != null) {
                totalsByType.put(p.getTipo(), p.getTotal());
            }
        }

        BigDecimal totalIncome = ApiV1Mapper.scaleMoney(totalsByType.get(TipoTransaccion.INGRESO));
        BigDecimal totalExpenses = ApiV1Mapper.scaleMoney(totalsByType.get(TipoTransaccion.GASTO));
        BigDecimal netBalance = ApiV1Mapper.scaleMoney(totalIncome.subtract(totalExpenses));
        Double savingsRate = calculateSavingsRate(netBalance, totalIncome);

        List<CategoryBreakdownItem> expensesByCategory = mapCategoryBreakdown(
                transaccionRepository.sumarPorCategoriaYTipo(
                        usuarioId, TipoTransaccion.GASTO, range.from(), range.to(), accountId),
                totalExpenses
        );

        List<CategoryBreakdownItem> incomeByCategory = mapCategoryBreakdown(
                transaccionRepository.sumarPorCategoriaYTipo(
                        usuarioId, TipoTransaccion.INGRESO, range.from(), range.to(), accountId),
                totalIncome
        );

        List<Transaccion> transactions = transaccionRepository.findFiltradas(
                usuarioId, range.from(), range.to(), accountId, null, null);

        List<TimelinePoint> timeline = effectivePeriod == AnalyticsPeriod.YEAR
                ? buildYearlyTimeline(ref.getYear(), transactions)
                : buildDailyTimeline(effectivePeriod, range, transactions);

        return new AnalyticsResponse(
                effectivePeriod.value(),
                ref,
                range.startDate(),
                range.endDate(),
                totalIncome,
                totalExpenses,
                netBalance,
                savingsRate,
                expensesByCategory,
                incomeByCategory,
                timeline
        );
    }

    private List<CategoryBreakdownItem> mapCategoryBreakdown(
            List<CategoriaTotalProjection> projections,
            BigDecimal grandTotal
    ) {
        return projections.stream()
                .map(p -> {
                    BigDecimal total = ApiV1Mapper.scaleMoney(p.getTotal());
                    return new CategoryBreakdownItem(
                            p.getCategoria(),
                            total,
                            p.getCantidad(),
                            calculatePercentage(total, grandTotal)
                    );
                })
                .toList();
    }

    private List<TimelinePoint> buildDailyTimeline(
            AnalyticsPeriod period,
            DateRange range,
            List<Transaccion> transactions
    ) {
        Map<LocalDate, BigDecimal> incomeByDay = new LinkedHashMap<>();
        Map<LocalDate, BigDecimal> expensesByDay = new LinkedHashMap<>();

        for (LocalDate d = range.startDate(); !d.isAfter(range.endDate()); d = d.plusDays(1)) {
            incomeByDay.put(d, ZERO_MONEY);
            expensesByDay.put(d, ZERO_MONEY);
        }

        for (Transaccion tx : transactions) {
            if (tx.getFecha() == null || tx.getImporte() == null) {
                continue;
            }
            LocalDate day = tx.getFecha().toLocalDate();
            if (!incomeByDay.containsKey(day)) {
                continue;
            }
            if (tx.getTipo() == TipoTransaccion.INGRESO) {
                incomeByDay.merge(day, tx.getImporte(), BigDecimal::add);
            } else if (tx.getTipo() == TipoTransaccion.GASTO) {
                expensesByDay.merge(day, tx.getImporte(), BigDecimal::add);
            }
        }

        List<TimelinePoint> points = new ArrayList<>(incomeByDay.size());
        for (LocalDate day : incomeByDay.keySet()) {
            BigDecimal inc = ApiV1Mapper.scaleMoney(incomeByDay.get(day));
            BigDecimal exp = ApiV1Mapper.scaleMoney(expensesByDay.get(day));
            String label = period == AnalyticsPeriod.WEEK
                    ? formatWeekday(day)
                    : String.format("%02d", day.getDayOfMonth());
            points.add(new TimelinePoint(label, day, inc, exp, ApiV1Mapper.scaleMoney(inc.subtract(exp))));
        }
        return points;
    }

    private List<TimelinePoint> buildYearlyTimeline(int year, List<Transaccion> transactions) {
        Map<Month, BigDecimal> incomeByMonth = new EnumMap<>(Month.class);
        Map<Month, BigDecimal> expensesByMonth = new EnumMap<>(Month.class);

        for (Month m : Month.values()) {
            incomeByMonth.put(m, ZERO_MONEY);
            expensesByMonth.put(m, ZERO_MONEY);
        }

        for (Transaccion tx : transactions) {
            if (tx.getFecha() == null || tx.getImporte() == null || tx.getFecha().getYear() != year) {
                continue;
            }
            Month m = tx.getFecha().getMonth();
            if (tx.getTipo() == TipoTransaccion.INGRESO) {
                incomeByMonth.merge(m, tx.getImporte(), BigDecimal::add);
            } else if (tx.getTipo() == TipoTransaccion.GASTO) {
                expensesByMonth.merge(m, tx.getImporte(), BigDecimal::add);
            }
        }

        List<TimelinePoint> points = new ArrayList<>(12);
        for (Month m : Month.values()) {
            BigDecimal inc = ApiV1Mapper.scaleMoney(incomeByMonth.get(m));
            BigDecimal exp = ApiV1Mapper.scaleMoney(expensesByMonth.get(m));
            LocalDate monthStart = YearMonth.of(year, m).atDay(1);
            points.add(new TimelinePoint(
                    formatMonthShort(m),
                    monthStart,
                    inc,
                    exp,
                    ApiV1Mapper.scaleMoney(inc.subtract(exp))
            ));
        }
        return points;
    }

    private static DateRange computeRange(AnalyticsPeriod period, LocalDate ref) {
        return switch (period) {
            case WEEK -> {
                LocalDate monday = ref.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                LocalDate sunday = monday.plusDays(6);
                yield new DateRange(monday, sunday, monday.atStartOfDay(), monday.plusWeeks(1).atStartOfDay());
            }
            case MONTH -> {
                LocalDate first = ref.withDayOfMonth(1);
                LocalDate last = ref.withDayOfMonth(ref.lengthOfMonth());
                yield new DateRange(first, last, first.atStartOfDay(), first.plusMonths(1).atStartOfDay());
            }
            case YEAR -> {
                LocalDate first = LocalDate.of(ref.getYear(), 1, 1);
                LocalDate last = LocalDate.of(ref.getYear(), 12, 31);
                yield new DateRange(first, last, first.atStartOfDay(), first.plusYears(1).atStartOfDay());
            }
        };
    }

    /**
     * Tasa de ahorro del período: neto entre ingresos, en porcentaje.
     * Devuelve {@code null} cuando los ingresos son menores que la base
     * mínima, porque con ingresos casi cero la tasa se dispara a cifras
     * absurdas (p. ej. -8.000 % gastando sin haber registrado ingresos).
     */
    static Double calculateSavingsRate(BigDecimal netBalance, BigDecimal totalIncome) {
        if (totalIncome.compareTo(DashboardApiService.MIN_VARIATION_BASE) < 0) {
            return null;
        }
        return calculatePercentage(netBalance, totalIncome);
    }

    private static double calculatePercentage(BigDecimal part, BigDecimal total) {
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            return 0.0;
        }
        return part.multiply(HUNDRED)
                .divide(total, 1, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private static String formatWeekday(LocalDate date) {
        String shortDay = switch (date.getDayOfWeek()) {
            case MONDAY -> "Lun";
            case TUESDAY -> "Mar";
            case WEDNESDAY -> "Mié";
            case THURSDAY -> "Jue";
            case FRIDAY -> "Vie";
            case SATURDAY -> "Sáb";
            case SUNDAY -> "Dom";
        };
        return String.format("%s %02d", shortDay, date.getDayOfMonth());
    }

    private static String formatMonthShort(Month month) {
        return switch (month) {
            case JANUARY -> "Ene";
            case FEBRUARY -> "Feb";
            case MARCH -> "Mar";
            case APRIL -> "Abr";
            case MAY -> "May";
            case JUNE -> "Jun";
            case JULY -> "Jul";
            case AUGUST -> "Ago";
            case SEPTEMBER -> "Sep";
            case OCTOBER -> "Oct";
            case NOVEMBER -> "Nov";
            case DECEMBER -> "Dic";
        };
    }

    private record DateRange(
            LocalDate startDate,
            LocalDate endDate,
            LocalDateTime from,
            LocalDateTime to
    ) {
    }
}
