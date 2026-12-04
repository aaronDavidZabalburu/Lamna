package com.lamna.finance.repository;

import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.Usuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CuentaRepository extends JpaRepository<Cuenta, UUID> {

    List<Cuenta> findByUsuario(Usuario usuario);

    List<Cuenta> findByUsuarioId(UUID usuarioId);

    boolean existsByIdAndUsuarioId(UUID id, UUID usuarioId);

    @Query("""
            SELECT DISTINCT c FROM Cuenta c
            LEFT JOIN FETCH c.usuario
            LEFT JOIN FETCH c.miembros
            WHERE c.usuario.id = :usuarioId
               OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId)
            """)
    List<Cuenta> findAllAccesiblesByUsuarioId(@Param("usuarioId") UUID usuarioId);

    Optional<Cuenta> findByCodigoInvitacion(String codigoInvitacion);

    boolean existsByCodigoInvitacion(String codigoInvitacion);

    @Query("""
            SELECT COUNT(c) > 0 FROM Cuenta c
            WHERE c.id = :cuentaId
              AND (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
            """)
    boolean tieneAccesoUsuario(@Param("cuentaId") UUID cuentaId, @Param("usuarioId") UUID usuarioId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Cuenta c WHERE c.id = :id")
    Optional<Cuenta> findByIdForUpdate(@Param("id") UUID id);
}
