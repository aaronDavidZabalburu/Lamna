package com.lamna.finance.repository;

import com.lamna.finance.entity.PresupuestoCategoria;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PresupuestoCategoriaRepository extends JpaRepository<PresupuestoCategoria, UUID> {

    List<PresupuestoCategoria> findByUsuarioIdOrderByCategoriaAsc(UUID usuarioId);

    Optional<PresupuestoCategoria> findByUsuarioIdAndCategoria(UUID usuarioId, String categoria);

    void deleteByUsuarioIdAndCategoria(UUID usuarioId, String categoria);
}
