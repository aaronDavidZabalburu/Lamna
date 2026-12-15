package com.lamna.api.v1.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record AnalyticsResponse(
        String period,
        LocalDate referenceDate,
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal totalIncome,
        BigDecimal totalExpenses,
        BigDecimal netBalance,
        // Tasa de ahorro; null cuando los ingresos del período son demasiado
        // pequeños para que el porcentaje tenga sentido (mismo criterio que
        // las variaciones del dashboard)
        Double savingsRate,
        List<CategoryBreakdownItem> expensesByCategory,
        List<CategoryBreakdownItem> incomeByCategory,
        List<TimelinePoint> timeline
) {
}
