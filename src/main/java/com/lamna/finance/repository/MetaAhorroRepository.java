package com.lamna.finance.repository;

import com.lamna.finance.entity.MetaAhorro;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MetaAhorroRepository extends JpaRepository<MetaAhorro, UUID> {

    List<MetaAhorro> findByUsuarioIdOrderByFechaObjetivoAscNombreAsc(UUID usuarioId);

    Optional<MetaAhorro> findByIdAndUsuarioId(UUID id, UUID usuarioId);
}
