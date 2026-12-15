package com.lamna.api.v1.dto;

import java.math.BigDecimal;

public record BudgetResponse(
        String category,
        BigDecimal monthlyLimit,
        BigDecimal spentThisMonth,
        double percentUsed
) {
}
