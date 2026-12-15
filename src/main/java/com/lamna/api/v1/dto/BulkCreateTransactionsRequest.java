package com.lamna.api.v1.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Importación de extracto bancario (v3): lote de movimientos ya
 * revisados en la vista previa del frontend.
 */
public record BulkCreateTransactionsRequest(
        @NotEmpty(message = "El lote no puede estar vacío")
        @Size(max = 500, message = "El lote no puede superar los 500 movimientos")
        List<@Valid CreateTransactionRequest> items
) {
}
