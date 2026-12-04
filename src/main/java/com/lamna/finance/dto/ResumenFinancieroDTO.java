package com.lamna.finance.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Builder
public record ResumenFinancieroDTO(
        @NotNull
        PeriodoFiltro periodo,

        @NotNull
        LocalDate fechaReferencia,

        @NotNull
        LocalDate fechaInicio,

        @NotNull
        LocalDate fechaFin,

        @NotNull
        @PositiveOrZero
        BigDecimal totalIngresos,

        @NotNull
        @PositiveOrZero
        BigDecimal totalGastos,

        @NotNull
        BigDecimal balanceNeto,

        @PositiveOrZero
        long movimientosHoy,

        @NotNull
        List<@Valid GastoPorCategoriaDTO> gastosPorCategoria,

        @NotNull
        List<@Valid EvolucionTemporalDTO> evolucionTemporal,

        @NotNull
        List<@Valid TransaccionResponseDTO> transacciones
) {
}
