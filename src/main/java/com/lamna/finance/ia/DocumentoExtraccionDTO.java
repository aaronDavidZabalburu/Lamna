package com.lamna.finance.ia;

import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.TipoTransaccion;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Resultado estructurado de la lectura multimodal de una factura, ticket o recibo.
 * Nunca se guarda directamente: el usuario debe validarlo en la tarjeta de confirmación.
 */
@Builder(toBuilder = true)
public record DocumentoExtraccionDTO(
        boolean esDocumentoFinanciero,
        String concepto,
        BigDecimal importe,
        TipoTransaccion tipo,
        CategoriaTransaccion categoria,
        LocalDate fechaDetectada,
        double nivelConfianza,
        String justificacion
) {
}
