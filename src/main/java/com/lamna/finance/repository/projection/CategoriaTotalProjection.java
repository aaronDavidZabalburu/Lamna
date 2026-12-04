package com.lamna.finance.repository.projection;

import com.lamna.finance.entity.CategoriaTransaccion;

import java.math.BigDecimal;

public interface CategoriaTotalProjection {

    CategoriaTransaccion getCategoria();

    BigDecimal getTotal();

    long getCantidad();
}
