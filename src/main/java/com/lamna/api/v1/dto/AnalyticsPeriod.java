package com.lamna.api.v1.dto;

import java.util.Locale;

public enum AnalyticsPeriod {
    WEEK("week"),
    MONTH("month"),
    YEAR("year");

    private final String value;

    AnalyticsPeriod(String value) {
        this.value = value;
    }

    public String value() {
        return value;
    }

    public static AnalyticsPeriod fromParam(String raw) {
        if (raw == null || raw.isBlank()) {
            return MONTH;
        }
        return switch (raw.trim().toLowerCase(Locale.ROOT)) {
            case "week" -> WEEK;
            case "month" -> MONTH;
            case "year" -> YEAR;
            default -> throw new IllegalArgumentException(
                    "Valor no válido para el parámetro 'period'. Valores permitidos: week, month, year");
        };
    }
}
