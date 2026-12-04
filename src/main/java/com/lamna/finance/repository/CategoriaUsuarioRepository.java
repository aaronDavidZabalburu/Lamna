package com.lamna.finance.repository;

import com.lamna.finance.entity.CategoriaUsuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CategoriaUsuarioRepository extends JpaRepository<CategoriaUsuario, UUID> {

    boolean existsByUsuarioId(UUID usuarioId);

    boolean existsByUsuarioIdAndClave(UUID usuarioId, String clave);

    List<CategoriaUsuario> findByUsuarioIdOrderBySistemaDescNombreAsc(UUID usuarioId);
}
