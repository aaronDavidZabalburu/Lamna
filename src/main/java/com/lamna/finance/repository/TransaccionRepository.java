package com.lamna.finance.repository;

import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.repository.projection.CategoriaTotalProjection;
import com.lamna.finance.repository.projection.TipoTotalProjection;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface TransaccionRepository extends JpaRepository<Transaccion, UUID> {

    List<Transaccion> findByCuentaOrderByFechaDesc(Cuenta cuenta);

    List<Transaccion> findByCuentaIdOrderByFechaDesc(UUID cuentaId);

    List<Transaccion> findByTransferenciaGrupoId(UUID transferenciaGrupoId);

    @Query("""
            SELECT t FROM Transaccion t
            JOIN FETCH t.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
            ORDER BY t.fecha DESC
            """)
    List<Transaccion> findRecientesByUsuarioId(
            @Param("usuarioId") UUID usuarioId,
            Pageable pageable
    );

    @Query("""
            SELECT t FROM Transaccion t
            JOIN FETCH t.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
              AND t.fecha >= :desde
              AND t.fecha < :hasta
              AND (:cuentaId IS NULL OR c.id = :cuentaId)
              AND (:categoria IS NULL OR t.categoria = :categoria)
              AND (:tipo IS NULL OR t.tipo = :tipo)
            ORDER BY t.fecha DESC
            """)
    List<Transaccion> findFiltradas(
            @Param("usuarioId") UUID usuarioId,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta,
            @Param("cuentaId") UUID cuentaId,
            @Param("categoria") String categoria,
            @Param("tipo") TipoTransaccion tipo
    );

    @Query("""
            SELECT t.categoria AS categoria, SUM(t.importe) AS total, COUNT(t) AS cantidad
            FROM Transaccion t
            JOIN t.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
              AND t.tipo = com.lamna.finance.entity.TipoTransaccion.GASTO
              AND t.fecha >= :desde
              AND t.fecha < :hasta
              AND (:cuentaId IS NULL OR c.id = :cuentaId)
              AND (:categoria IS NULL OR t.categoria = :categoria)
            GROUP BY t.categoria
            ORDER BY SUM(t.importe) DESC
            """)
    List<CategoriaTotalProjection> sumarGastosPorCategoria(
            @Param("usuarioId") UUID usuarioId,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta,
            @Param("cuentaId") UUID cuentaId,
            @Param("categoria") String categoria
    );

    @Query("""
            SELECT t.tipo AS tipo, SUM(t.importe) AS total
            FROM Transaccion t
            JOIN t.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
              AND t.tipo IN (com.lamna.finance.entity.TipoTransaccion.INGRESO, com.lamna.finance.entity.TipoTransaccion.GASTO)
              AND t.fecha >= :desde
              AND t.fecha < :hasta
              AND (:cuentaId IS NULL OR c.id = :cuentaId)
              AND (:categoria IS NULL OR t.categoria = :categoria)
            GROUP BY t.tipo
            """)
    List<TipoTotalProjection> sumarPorTipo(
            @Param("usuarioId") UUID usuarioId,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta,
            @Param("cuentaId") UUID cuentaId,
            @Param("categoria") String categoria
    );

    @Query("""
            SELECT COUNT(t) FROM Transaccion t
            JOIN t.cuenta c
            WHERE (c.usuario.id = :usuarioId OR EXISTS (SELECT m FROM c.miembros m WHERE m.id = :usuarioId))
              AND t.fecha >= :desde
              AND t.fecha < :hasta
            """)
    long countMovimientosEnRango(
            @Param("usuarioId") UUID usuarioId,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Transaccion t
            SET t.categoria = :categoriaDestino
            WHERE t.categoria = :categoriaOrigen
              AND t.cuenta.id IN :cuentaIds
            """)
    int reasignarCategoriaEnCuentas(
            @Param("cuentaIds") Collection<UUID> cuentaIds,
            @Param("categoriaOrigen") String categoriaOrigen,
            @Param("categoriaDestino") String categoriaDestino
    );
}
