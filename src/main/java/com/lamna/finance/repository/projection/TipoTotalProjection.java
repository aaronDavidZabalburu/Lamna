package com.lamna.finance.repository.projection;

import com.lamna.finance.entity.TipoTransaccion;

import java.math.BigDecimal;

public interface TipoTotalProjection {

    TipoTransaccion getTipo();

    BigDecimal getTotal();
}
