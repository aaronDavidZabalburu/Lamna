package com.lamna.api.v1.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Porcentajes de variación del dashboard y tasa de ahorro de analítica.
 * Regresión del bug detectado en uso real: cuenta creada con saldo inicial
 * y sin ingresos registrados mostraba una variación de -8.000 % porque la
 * base del mes anterior era casi cero.
 */
class DashboardApiServiceTest {

    @Test
    void variacionConBaseAnteriorCasiCeroDebeSerNula() {
        // Neto del mes anterior de 1 € y gastos de 80 € sin ingresos este mes:
        // antes devolvía -8.100 %, ahora no hay porcentaje que enseñar
        assertThat(DashboardApiService.calculateVariationPercent(
                new BigDecimal("-80.00"), new BigDecimal("1.00"))).isNull();
    }

    @Test
    void variacionConBaseAnteriorCeroYActualDistintoDebeSerNula() {
        assertThat(DashboardApiService.calculateVariationPercent(
                new BigDecimal("500.00"), BigDecimal.ZERO)).isNull();
        assertThat(DashboardApiService.calculateVariationPercent(
                new BigDecimal("-500.00"), BigDecimal.ZERO)).isNull();
    }

    @Test
    void variacionConAmbosMesesACeroDebeSerCero() {
        assertThat(DashboardApiService.calculateVariationPercent(
                BigDecimal.ZERO, BigDecimal.ZERO)).isEqualTo(0.0);
    }

    @Test
    void variacionConBaseSuficienteDebeCalcularElPorcentaje() {
        assertThat(DashboardApiService.calculateVariationPercent(
                new BigDecimal("1600.00"), new BigDecimal("1000.00"))).isEqualTo(60.0);
        assertThat(DashboardApiService.calculateVariationPercent(
                new BigDecimal("800.00"), new BigDecimal("1000.00"))).isEqualTo(-20.0);
    }

    @Test
    void variacionConBaseAnteriorNegativaSuficienteDebeCalcularElPorcentaje() {
        // Pasar de -200 € a -100 € es mejorar un 50 %
        assertThat(DashboardApiService.calculateVariationPercent(
                new BigDecimal("-100.00"), new BigDecimal("-200.00"))).isEqualTo(50.0);
    }

    @Test
    void tasaDeAhorroSinIngresosDebeSerNula() {
        assertThat(AnalyticsApiService.calculateSavingsRate(
                new BigDecimal("-80.00"), BigDecimal.ZERO)).isNull();
    }

    @Test
    void tasaDeAhorroConIngresosMinimosDebeSerNula() {
        assertThat(AnalyticsApiService.calculateSavingsRate(
                new BigDecimal("-80.00"), new BigDecimal("1.00"))).isNull();
    }

    @Test
    void tasaDeAhorroConIngresosSuficientesDebeCalcularElPorcentaje() {
        assertThat(AnalyticsApiService.calculateSavingsRate(
                new BigDecimal("600.00"), new BigDecimal("1000.00"))).isEqualTo(60.0);
    }
}
