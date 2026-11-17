package com.lamna.finance.repository;

import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Transaccion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface TransaccionRepository extends JpaRepository<Transaccion, UUID> {

    List<Transaccion> findByCuentaOrderByFechaDesc(Cuenta cuenta);

    List<Transaccion> findByCuentaIdOrderByFechaDesc(UUID cuentaId);
}
