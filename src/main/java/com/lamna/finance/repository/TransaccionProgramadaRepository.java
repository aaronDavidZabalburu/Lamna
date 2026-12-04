package com.lamna.finance.repository;

import com.lamna.finance.entity.TransaccionProgramada;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface TransaccionProgramadaRepository extends JpaRepository<TransaccionProgramada, UUID> {

    @Query("SELECT tp FROM TransaccionProgramada tp JOIN FETCH tp.cuenta c WHERE tp.activa = true AND tp.proximaEjecucion <= :fecha")
    List<TransaccionProgramada> findPendientesHasta(@Param("fecha") LocalDate fecha);

    @Query("""
            SELECT tp FROM TransaccionProgramada tp
            JOIN FETCH tp.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
              AND tp.activa = true
              AND tp.proximaEjecucion <= :fecha
            """)
    List<TransaccionProgramada> findPendientesUsuarioHasta(
            @Param("usuarioId") UUID usuarioId,
            @Param("fecha") LocalDate fecha
    );

    @Query("""
            SELECT tp FROM TransaccionProgramada tp
            JOIN FETCH tp.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
            ORDER BY tp.activa DESC, tp.proximaEjecucion ASC
            """)
    List<TransaccionProgramada> findByUsuarioIdOrderByProximaEjecucion(@Param("usuarioId") UUID usuarioId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE TransaccionProgramada tp
            SET tp.categoria = :categoriaDestino
            WHERE tp.categoria = :categoriaOrigen
              AND tp.cuenta.id IN :cuentaIds
            """)
    int reasignarCategoriaEnCuentas(
            @Param("cuentaIds") Collection<UUID> cuentaIds,
            @Param("categoriaOrigen") String categoriaOrigen,
            @Param("categoriaDestino") String categoriaDestino
    );
}
