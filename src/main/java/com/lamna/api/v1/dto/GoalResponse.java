package com.lamna.api.v1.dto;

import com.lamna.finance.entity.MetaAhorro;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.UUID;

public record GoalResponse(
        UUID id,
        String name,
        String icon,
        String colorHex,
        BigDecimal targetAmount,
        BigDecimal savedAmount,
        LocalDate targetDate,
        double percentSaved
) {

    public static GoalResponse from(MetaAhorro meta) {
        double porcentaje = meta.getObjetivo().signum() > 0
                ? meta.getAhorrado().multiply(BigDecimal.valueOf(100))
                        .divide(meta.getObjetivo(), 1, RoundingMode.HALF_UP)
                        .doubleValue()
                : 0.0;
        return new GoalResponse(
                meta.getId(),
                meta.getNombre(),
                meta.getIcono(),
                meta.getColorHex(),
                meta.getObjetivo(),
                meta.getAhorrado(),
                meta.getFechaObjetivo(),
                porcentaje
        );
    }
}
