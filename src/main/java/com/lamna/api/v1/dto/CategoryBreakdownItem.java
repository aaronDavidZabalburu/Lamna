package com.lamna.api.v1.dto;

import java.math.BigDecimal;

public record CategoryBreakdownItem(
        String category,
        BigDecimal total,
        long count,
        double percentage
) {
}
