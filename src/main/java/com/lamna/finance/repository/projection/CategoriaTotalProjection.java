package com.lamna.finance.repository.projection;

import java.math.BigDecimal;

public interface CategoriaTotalProjection {

    String getCategoria();

    BigDecimal getTotal();

    long getCantidad();
}
