package com.lamna.finance.service;

import com.lamna.finance.dto.EvolucionTemporalDTO;
import com.lamna.finance.dto.GastoPorCategoriaDTO;
import com.lamna.finance.dto.PeriodoFiltro;
import com.lamna.finance.dto.ResumenFinancieroDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.UsuarioNoEncontradoException;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.repository.projection.CategoriaTotalProjection;
import com.lamna.finance.repository.projection.TipoTotalProjection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ResumenFinancieroServiceTest {

    private static final String EMAIL_USUARIO = "ana@lamna.dev";

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private TransaccionRepository transaccionRepository;

    @Mock
    private TransaccionProgramadaService transaccionProgramadaService;

    private ResumenFinancieroService service;
    private Usuario usuario;
    private Cuenta cuentaPrincipal;

    @BeforeEach
    void setUp() {
        TransaccionMapper transaccionMapper = new TransaccionMapper();
        service = new ResumenFinancieroService(
                usuarioRepository,
                cuentaRepository,
                transaccionRepository,
                transaccionMapper,
                transaccionProgramadaService
        );

        usuario = Usuario.builder()
                .id(UUID.randomUUID())
                .email(EMAIL_USUARIO)
                .nombre("Ana")
                .build();

        cuentaPrincipal = Cuenta.builder()
                .id(UUID.randomUUID())
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("2500.00"))
                .usuario(usuario)
                .build();
    }

    @Test
    void periodoDiaDebeCalcularRangoExactoYGenerarSeisFranjasDeCuatroHorasConCeros() {
        LocalDate fecha = LocalDate.of(2026, 3, 15);
        LocalDateTime desdeEsperado = LocalDateTime.of(2026, 3, 15, 0, 0);
        LocalDateTime hastaEsperado = LocalDateTime.of(2026, 3, 16, 0, 0);

        Transaccion cafe = transaccion("Café y desayuno", "14.50", TipoTransaccion.GASTO,
                CategoriaTransaccion.RESTAURANTES, LocalDateTime.of(2026, 3, 15, 9, 15));
        Transaccion compra = transaccion("Mercadona", "25.50", TipoTransaccion.GASTO,
                CategoriaTransaccion.SUPERMERCADO, LocalDateTime.of(2026, 3, 15, 11, 45));
        Transaccion bizum = transaccion("Bizum cena", "100.00", TipoTransaccion.INGRESO,
                CategoriaTransaccion.OTROS, LocalDateTime.of(2026, 3, 15, 21, 30));

        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(transaccionRepository.findFiltradas(usuario.getId(), desdeEsperado, hastaEsperado, null, null, null))
                .thenReturn(List.of(bizum, compra, cafe));
        when(transaccionRepository.sumarGastosPorCategoria(usuario.getId(), desdeEsperado, hastaEsperado, null, null))
                .thenReturn(List.of(
                        categoriaProjection(CategoriaTransaccion.SUPERMERCADO, "25.50", 1L),
                        categoriaProjection(CategoriaTransaccion.RESTAURANTES, "14.50", 1L)
                ));
        when(transaccionRepository.sumarPorTipo(usuario.getId(), desdeEsperado, hastaEsperado, null, null))
                .thenReturn(List.of(
                        tipoProjection(TipoTransaccion.INGRESO, "100.00"),
                        tipoProjection(TipoTransaccion.GASTO, "40.00")
                ));

        ResumenFinancieroDTO resumen = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.DIA, fecha, null, null, null);

        assertThat(resumen.periodo()).isEqualTo(PeriodoFiltro.DIA);
        assertThat(resumen.fechaReferencia()).isEqualTo(fecha);
        assertThat(resumen.fechaInicio()).isEqualTo(fecha);
        assertThat(resumen.fechaFin()).isEqualTo(fecha);
        assertThat(resumen.totalIngresos()).isEqualByComparingTo("100.00");
        assertThat(resumen.totalGastos()).isEqualByComparingTo("40.00");
        assertThat(resumen.balanceNeto()).isEqualByComparingTo("60.00");

        assertThat(resumen.evolucionTemporal())
                .hasSize(6)
                .extracting(EvolucionTemporalDTO::etiqueta)
                .containsExactly("00:00", "04:00", "08:00", "12:00", "16:00", "20:00");
        assertThat(resumen.evolucionTemporal())
                .allSatisfy(punto -> assertThat(punto.fecha()).isEqualTo(fecha));

        // 00:00, 04:00, 12:00 y 16:00 rellenos con 0.00
        assertThat(resumen.evolucionTemporal().get(0).ingresos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(0).gastos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(1).gastos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(3).gastos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(4).ingresos()).isEqualByComparingTo("0.00");

        // 08:00 acumula 09:15 (14.50) + 11:45 (25.50) = 40.00
        assertThat(resumen.evolucionTemporal().get(2).ingresos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(2).gastos()).isEqualByComparingTo("40.00");

        // 20:00 acumula 21:30 (100.00)
        assertThat(resumen.evolucionTemporal().get(5).ingresos()).isEqualByComparingTo("100.00");
        assertThat(resumen.evolucionTemporal().get(5).gastos()).isEqualByComparingTo("0.00");
    }

    @Test
    void periodoSemanaDebeCalcularLunesADomingoConCambioDeMesYAnioYRellenarSietePuntos() {
        // Jueves 1 de enero de 2026 -> Semana ISO: lunes 29 dic 2025 a domingo 4 ene 2026
        LocalDate fechaRef = LocalDate.of(2026, 1, 1);
        LocalDateTime desdeEsperado = LocalDateTime.of(2025, 12, 29, 0, 0);
        LocalDateTime hastaEsperado = LocalDateTime.of(2026, 1, 5, 0, 0);

        Transaccion ingresoLunes = transaccion("Nómina extra", "500.00", TipoTransaccion.INGRESO,
                CategoriaTransaccion.NOMINA, LocalDateTime.of(2025, 12, 29, 10, 0));
        Transaccion gastoJueves = transaccion("Cena Año Nuevo", "75.00", TipoTransaccion.GASTO,
                CategoriaTransaccion.RESTAURANTES, LocalDateTime.of(2026, 1, 1, 20, 0));

        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(transaccionRepository.findFiltradas(usuario.getId(), desdeEsperado, hastaEsperado, null, null, null))
                .thenReturn(List.of(gastoJueves, ingresoLunes));
        when(transaccionRepository.sumarGastosPorCategoria(usuario.getId(), desdeEsperado, hastaEsperado, null, null))
                .thenReturn(List.of(categoriaProjection(CategoriaTransaccion.RESTAURANTES, "75.00", 1L)));
        when(transaccionRepository.sumarPorTipo(usuario.getId(), desdeEsperado, hastaEsperado, null, null))
                .thenReturn(List.of(
                        tipoProjection(TipoTransaccion.INGRESO, "500.00"),
                        tipoProjection(TipoTransaccion.GASTO, "75.00")
                ));

        ResumenFinancieroDTO resumen = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.SEMANA, fechaRef, null, null, null);

        assertThat(resumen.fechaInicio()).isEqualTo(LocalDate.of(2025, 12, 29));
        assertThat(resumen.fechaFin()).isEqualTo(LocalDate.of(2026, 1, 4));
        assertThat(resumen.balanceNeto()).isEqualByComparingTo("425.00");

        assertThat(resumen.evolucionTemporal())
                .hasSize(7)
                .extracting(EvolucionTemporalDTO::etiqueta)
                .containsExactly("Lun 29", "Mar 30", "Mié 31", "Jue 01", "Vie 02", "Sáb 03", "Dom 04");

        assertThat(resumen.evolucionTemporal().get(0).fecha()).isEqualTo(LocalDate.of(2025, 12, 29));
        assertThat(resumen.evolucionTemporal().get(0).ingresos()).isEqualByComparingTo("500.00");
        assertThat(resumen.evolucionTemporal().get(0).gastos()).isEqualByComparingTo("0.00");

        assertThat(resumen.evolucionTemporal().get(1).ingresos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(1).gastos()).isEqualByComparingTo("0.00");

        assertThat(resumen.evolucionTemporal().get(3).fecha()).isEqualTo(LocalDate.of(2026, 1, 1));
        assertThat(resumen.evolucionTemporal().get(3).ingresos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(3).gastos()).isEqualByComparingTo("75.00");

        assertThat(resumen.evolucionTemporal().get(6).fecha()).isEqualTo(LocalDate.of(2026, 1, 4));
        assertThat(resumen.evolucionTemporal().get(6).ingresos()).isEqualByComparingTo("0.00");
        assertThat(resumen.evolucionTemporal().get(6).gastos()).isEqualByComparingTo("0.00");
    }

    @Test
    void periodoMesEnDiciembreDebeCruzarAlAnioSiguienteYGenerarTreintaYUnPuntos() {
        LocalDate fechaRef = LocalDate.of(2025, 12, 15);
        LocalDateTime desdeEsperado = LocalDateTime.of(2025, 12, 1, 0, 0);
        LocalDateTime hastaEsperado = LocalDateTime.of(2026, 1, 1, 0, 0);

        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(transaccionRepository.findFiltradas(usuario.getId(), desdeEsperado, hastaEsperado, null, null, null))
                .thenReturn(List.of());
        when(transaccionRepository.sumarGastosPorCategoria(usuario.getId(), desdeEsperado, hastaEsperado, null, null))
                .thenReturn(List.of());
        when(transaccionRepository.sumarPorTipo(usuario.getId(), desdeEsperado, hastaEsperado, null, null))
                .thenReturn(List.of());

        ResumenFinancieroDTO resumen = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.MES, fechaRef, null, null, null);

        assertThat(resumen.fechaInicio()).isEqualTo(LocalDate.of(2025, 12, 1));
        assertThat(resumen.fechaFin()).isEqualTo(LocalDate.of(2025, 12, 31));
        assertThat(resumen.evolucionTemporal()).hasSize(31);
        assertThat(resumen.evolucionTemporal().getFirst().etiqueta()).isEqualTo("01");
        assertThat(resumen.evolucionTemporal().getFirst().fecha()).isEqualTo(LocalDate.of(2025, 12, 1));
        assertThat(resumen.evolucionTemporal().getLast().etiqueta()).isEqualTo("31");
        assertThat(resumen.evolucionTemporal().getLast().fecha()).isEqualTo(LocalDate.of(2025, 12, 31));
        assertThat(resumen.evolucionTemporal()).allSatisfy(punto -> {
            assertThat(punto.ingresos()).isEqualByComparingTo("0.00");
            assertThat(punto.gastos()).isEqualByComparingTo("0.00");
        });
    }

    @Test
    void periodoMesEnFebreroNoBisiestoYFebreroBisiestoDebeGenerar28Y29Puntos() {
        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(transaccionRepository.findFiltradas(eq(usuario.getId()), any(), any(), isNull(), isNull(), isNull()))
                .thenReturn(List.of());
        when(transaccionRepository.sumarGastosPorCategoria(eq(usuario.getId()), any(), any(), isNull(), isNull()))
                .thenReturn(List.of());
        when(transaccionRepository.sumarPorTipo(eq(usuario.getId()), any(), any(), isNull(), isNull()))
                .thenReturn(List.of());

        ResumenFinancieroDTO feb2025 = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.MES, LocalDate.of(2025, 2, 10), null, null, null);
        ResumenFinancieroDTO feb2024 = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.MES, LocalDate.of(2024, 2, 10), null, null, null);

        assertThat(feb2025.fechaFin()).isEqualTo(LocalDate.of(2025, 2, 28));
        assertThat(feb2025.evolucionTemporal()).hasSize(28);
        assertThat(feb2025.evolucionTemporal().getLast().etiqueta()).isEqualTo("28");

        assertThat(feb2024.fechaFin()).isEqualTo(LocalDate.of(2024, 2, 29));
        assertThat(feb2024.evolucionTemporal()).hasSize(29);
        assertThat(feb2024.evolucionTemporal().getLast().etiqueta()).isEqualTo("29");
    }

    @Test
    void debeRechazarCuentaDeOtroUsuarioPorIdorLanzandoCuentaNoEncontradaException() {
        UUID cuentaAjenaId = UUID.randomUUID();

        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(cuentaRepository.existsByIdAndUsuarioId(cuentaAjenaId, usuario.getId())).thenReturn(false);

        assertThatThrownBy(() -> service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.MES, LocalDate.of(2026, 4, 10), cuentaAjenaId, null, null))
                .isInstanceOf(CuentaNoEncontradaException.class)
                .hasMessageContaining(cuentaAjenaId.toString());

        verifyNoInteractions(transaccionRepository);
    }

    @Test
    void debeCalcularBalanceNetoPorcentajesRedondeadosYPropagarFiltrosConCuentaPropia() {
        LocalDate fechaRef = LocalDate.of(2026, 4, 15);
        LocalDateTime desde = LocalDateTime.of(2026, 4, 1, 0, 0);
        LocalDateTime hasta = LocalDateTime.of(2026, 5, 1, 0, 0);
        UUID cuentaId = cuentaPrincipal.getId();

        Transaccion alquiler = transaccion("Alquiler piso", "200.00", TipoTransaccion.GASTO,
                CategoriaTransaccion.HOGAR, LocalDateTime.of(2026, 4, 2, 8, 0));

        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(cuentaRepository.existsByIdAndUsuarioId(cuentaId, usuario.getId())).thenReturn(true);
        when(transaccionRepository.findFiltradas(
                usuario.getId(), desde, hasta, cuentaId, CategoriaTransaccion.HOGAR, TipoTransaccion.GASTO))
                .thenReturn(List.of(alquiler));
        when(transaccionRepository.sumarGastosPorCategoria(
                usuario.getId(), desde, hasta, cuentaId, CategoriaTransaccion.HOGAR))
                .thenReturn(List.of(
                        categoriaProjection(CategoriaTransaccion.HOGAR, "200.00", 2L),
                        categoriaProjection(CategoriaTransaccion.SUPERMERCADO, "100.00", 3L)
                ));
        when(transaccionRepository.sumarPorTipo(
                usuario.getId(), desde, hasta, cuentaId, CategoriaTransaccion.HOGAR))
                .thenReturn(List.of(
                        tipoProjection(TipoTransaccion.INGRESO, "1500.00"),
                        tipoProjection(TipoTransaccion.GASTO, "300.00")
                ));

        ResumenFinancieroDTO resumen = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.MES, fechaRef, cuentaId, CategoriaTransaccion.HOGAR, TipoTransaccion.GASTO);

        assertThat(resumen.totalIngresos()).isEqualByComparingTo("1500.00");
        assertThat(resumen.totalGastos()).isEqualByComparingTo("300.00");
        assertThat(resumen.balanceNeto()).isEqualByComparingTo("1200.00");

        assertThat(resumen.gastosPorCategoria()).containsExactly(
                GastoPorCategoriaDTO.builder()
                        .categoria(CategoriaTransaccion.HOGAR)
                        .total(new BigDecimal("200.00"))
                        .cantidad(2L)
                        .porcentaje(66.7)
                        .build(),
                GastoPorCategoriaDTO.builder()
                        .categoria(CategoriaTransaccion.SUPERMERCADO)
                        .total(new BigDecimal("100.00"))
                        .cantidad(3L)
                        .porcentaje(33.3)
                        .build()
        );

        assertThat(resumen.transacciones()).hasSize(1);
        assertThat(resumen.transacciones().getFirst().cuentaId()).isEqualTo(cuentaId);
        assertThat(resumen.transacciones().getFirst().cuentaNombre()).isEqualTo("Cuenta Nómina");

        verify(cuentaRepository).existsByIdAndUsuarioId(cuentaId, usuario.getId());
    }

    @Test
    void sinMovimientosDebeDevolverCerosYUsarFechaActualCuandoFechaReferenciaEsNull() {
        LocalDate hoy = LocalDate.now();

        when(usuarioRepository.findByEmail(EMAIL_USUARIO)).thenReturn(Optional.of(usuario));
        when(transaccionRepository.findFiltradas(eq(usuario.getId()), any(), any(), isNull(), isNull(), isNull()))
                .thenReturn(List.of());
        when(transaccionRepository.sumarGastosPorCategoria(eq(usuario.getId()), any(), any(), isNull(), isNull()))
                .thenReturn(List.of());
        when(transaccionRepository.sumarPorTipo(eq(usuario.getId()), any(), any(), isNull(), isNull()))
                .thenReturn(List.of());

        ResumenFinancieroDTO resumen = service.obtenerResumen(
                EMAIL_USUARIO, PeriodoFiltro.DIA, null, null, null, null);

        assertThat(resumen.fechaReferencia()).isEqualTo(hoy);
        assertThat(resumen.fechaInicio()).isEqualTo(hoy);
        assertThat(resumen.fechaFin()).isEqualTo(hoy);
        assertThat(resumen.totalIngresos()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(resumen.totalGastos()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(resumen.balanceNeto()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(resumen.gastosPorCategoria()).isEmpty();
        assertThat(resumen.transacciones()).isEmpty();
        assertThat(resumen.evolucionTemporal()).hasSize(6);
    }

    @Test
    void debeLanzarUsuarioNoEncontradoCuandoElEmailNoExiste() {
        when(usuarioRepository.findByEmail("desconocido@lamna.dev")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.obtenerResumen(
                "desconocido@lamna.dev", PeriodoFiltro.MES, LocalDate.of(2026, 4, 1), null, null, null))
                .isInstanceOf(UsuarioNoEncontradoException.class);

        verifyNoInteractions(cuentaRepository, transaccionRepository);
    }

    private Transaccion transaccion(
            String concepto,
            String importe,
            TipoTransaccion tipo,
            CategoriaTransaccion categoria,
            LocalDateTime fecha
    ) {
        return Transaccion.builder()
                .id(UUID.randomUUID())
                .concepto(concepto)
                .importe(new BigDecimal(importe))
                .tipo(tipo)
                .categoria(categoria)
                .fecha(fecha)
                .cuenta(cuentaPrincipal)
                .build();
    }

    private CategoriaTotalProjection categoriaProjection(
            CategoriaTransaccion categoria,
            String total,
            long cantidad
    ) {
        return new CategoriaTotalProjection() {
            @Override
            public CategoriaTransaccion getCategoria() {
                return categoria;
            }

            @Override
            public BigDecimal getTotal() {
                return new BigDecimal(total);
            }

            @Override
            public long getCantidad() {
                return cantidad;
            }
        };
    }

    private TipoTotalProjection tipoProjection(TipoTransaccion tipo, String total) {
        return new TipoTotalProjection() {
            @Override
            public TipoTransaccion getTipo() {
                return tipo;
            }

            @Override
            public BigDecimal getTotal() {
                return new BigDecimal(total);
            }
        };
    }
}
