package com.lamna.finance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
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

@Entity
@Table(
        name = "transacciones_programadas",
        indexes = {
                @Index(name = "idx_prog_activa_proxima", columnList = "activa, proxima_ejecucion"),
                @Index(name = "idx_prog_cuenta", columnList = "cuenta_id")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TransaccionProgramada {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String concepto;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal importe;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "VARCHAR(50)")
    private TipoTransaccion tipo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "VARCHAR(50)")
    private CategoriaTransaccion categoria;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "VARCHAR(50)")
    private FrecuenciaProgramada frecuencia;

    @Column(name = "dia_ejecucion", nullable = false)
    private Integer diaEjecucion;

    @Column(name = "mes_ejecucion")
    private Integer mesEjecucion;

    @Column(name = "proxima_ejecucion", nullable = false)
    private LocalDate proximaEjecucion;

    @Column(name = "ultima_ejecucion")
    private LocalDate ultimaEjecucion;

    @Builder.Default
    @Column(nullable = false)
    private boolean activa = true;

    @Column(name = "ultimo_error", length = 255)
    private String ultimoError;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cuenta_id", nullable = false)
    private Cuenta cuenta;
}
