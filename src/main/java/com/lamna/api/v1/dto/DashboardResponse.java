package com.lamna.api.v1.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        BigDecimal totalBalance,
        BigDecimal monthlyIncome,
        BigDecimal monthlyExpenses,
        BigDecimal monthlyNet,
        double balanceVariationPercent,
        double incomeVariationPercent,
        double expensesVariationPercent,
        List<AccountResponse> accounts,
        List<TransactionResponse> recentTransactions
) {
}
