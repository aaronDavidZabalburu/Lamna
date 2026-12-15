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
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Meta de ahorro (v3, Bloque 4): objetivo con importe meta, lo ya
 * apartado y fecha objetivo opcional. Es un marcador de progreso,
 * no mueve dinero entre cuentas.
 */
@Entity
@Table(name = "metas_ahorro")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MetaAhorro {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(nullable = false, length = 80)
    private String nombre;

    @Column(nullable = false, length = 50)
    private String icono;

    @Column(name = "color_hex", nullable = false, length = 16)
    private String colorHex;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal objetivo;

    @Column(nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal ahorrado = BigDecimal.ZERO;

    @Column(name = "fecha_objetivo")
    private LocalDate fechaObjetivo;
}
