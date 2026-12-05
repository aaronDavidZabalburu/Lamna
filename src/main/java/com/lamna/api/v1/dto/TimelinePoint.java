package com.lamna.api.v1.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TimelinePoint(
        String label,
        LocalDate date,
        BigDecimal income,
        BigDecimal expenses,
        BigDecimal net
) {
}
