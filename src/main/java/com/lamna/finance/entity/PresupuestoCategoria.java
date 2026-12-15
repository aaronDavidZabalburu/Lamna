package com.lamna.finance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Presupuesto suave mensual por categoría (v3, Bloque 4).
 * No bloquea gastos: solo avisa de cuánto llevas del límite.
 */
@Entity
@Table(
        name = "presupuestos_categoria",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_presupuesto_usuario_categoria",
                columnNames = {"usuario_id", "categoria"}
        )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PresupuestoCategoria {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(nullable = false, length = 60)
    private String categoria;

    @Column(name = "limite_mensual", nullable = false, precision = 19, scale = 2)
    private BigDecimal limiteMensual;
}
