package com.lamna.api.v1.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        BigDecimal totalBalance,
        BigDecimal monthlyIncome,
        BigDecimal monthlyExpenses,
        BigDecimal monthlyNet,
        // Porcentajes de variación frente al mes anterior; null cuando la base
        // anterior es demasiado pequeña para que el porcentaje tenga sentido
        Double balanceVariationPercent,
        Double incomeVariationPercent,
        Double expensesVariationPercent,
        List<AccountResponse> accounts,
        List<TransactionResponse> recentTransactions
) {
}
