package com.lamna.finance.service;

import com.lamna.finance.dto.TransaccionProgramadaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.FrecuenciaProgramada;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.entity.TransaccionProgramada;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionProgramadaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TransaccionProgramadaServiceTest {

    @Mock
    private TransaccionProgramadaRepository transaccionProgramadaRepository;

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private TransaccionRepository transaccionRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    private TransaccionService transaccionService;
    private TransaccionProgramadaService programadaService;
    private Usuario propietario;
    private Usuario otroUsuario;

    @BeforeEach
    void setUp() {
        CuentaService cuentaService = new CuentaService(cuentaRepository, usuarioRepository, new CuentaMapper());
        transaccionService = new TransaccionService(
                transaccionRepository,
                cuentaRepository,
                new TransaccionMapper(),
                cuentaService
        );
        programadaService = new TransaccionProgramadaService(
                transaccionProgramadaRepository,
                cuentaRepository,
                transaccionService,
                null,
                null
        );
        propietario = Usuario.builder().id(UUID.randomUUID()).email("ana@lamna.dev").nombre("Ana").build();
        otroUsuario = Usuario.builder().id(UUID.randomUUID()).email("otro@lamna.dev").nombre("Otro").build();
    }

    @Test
    void calcularPrimeraEjecucionMensualDebeElegirMesActualOSiguienteYAjustarDia31() {
        // Día aún no pasado este mes (hoy = 10 mar, día = 15) -> 15 mar
        assertThat(programadaService.calcularPrimeraEjecucion(
                FrecuenciaProgramada.MENSUAL, 15, null, LocalDate.of(2026, 3, 10)))
                .isEqualTo(LocalDate.of(2026, 3, 15));

        // Día coincide exactamente con hoy (hoy = 1 mar, día = 1) -> 1 mar (se ejecuta hoy)
        assertThat(programadaService.calcularPrimeraEjecucion(
                FrecuenciaProgramada.MENSUAL, 1, null, LocalDate.of(2026, 3, 1)))
                .isEqualTo(LocalDate.of(2026, 3, 1));

        // Día ya pasado este mes (hoy = 10 mar, día = 3) -> 3 abr
        assertThat(programadaService.calcularPrimeraEjecucion(
                FrecuenciaProgramada.MENSUAL, 3, null, LocalDate.of(2026, 3, 10)))
                .isEqualTo(LocalDate.of(2026, 4, 3));

        // Ajuste de día 31 en febrero no bisiesto (hoy = 10 feb 2026) -> 28 feb 2026
        assertThat(programadaService.calcularPrimeraEjecucion(
                FrecuenciaProgramada.MENSUAL, 31, null, LocalDate.of(2026, 2, 10)))
                .isEqualTo(LocalDate.of(2026, 2, 28));

        // Ajuste de día 31 en noviembre (30 días) -> 30 nov 2026
        assertThat(programadaService.calcularPrimeraEjecucion(
                FrecuenciaProgramada.MENSUAL, 31, null, LocalDate.of(2026, 11, 5)))
                .isEqualTo(LocalDate.of(2026, 11, 30));

        // Siguiente ejecución desde 31 ene 2026 con día 31 -> 28 feb 2026
        assertThat(programadaService.calcularSiguienteEjecucion(
                FrecuenciaProgramada.MENSUAL, 31, null, LocalDate.of(2026, 1, 31)))
                .isEqualTo(LocalDate.of(2026, 2, 28));
    }

    @Test
    void calcularPrimeraEjecucionSemanalDebeRechazarDiaFueraDeRango() {
        assertThatThrownBy(() -> programadaService.calcularPrimeraEjecucion(
                FrecuenciaProgramada.SEMANAL, 8, null, LocalDate.of(2026, 3, 10)))
                .isInstanceOf(FechaTransaccionInvalidaException.class);
    }

    @Test
    void ejecutarReglaVencidaDebeGenerarTransaccionActualizarSaldoYAvanzarProximaEjecucion() {
        UUID cuentaId = UUID.randomUUID();
        UUID reglaId = UUID.randomUUID();
        LocalDate hoy = LocalDate.now();

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("1000.00"))
                .usuario(propietario)
                .build();

        TransaccionProgramada regla = TransaccionProgramada.builder()
                .id(reglaId)
                .concepto("Nómina mensual")
                .importe(new BigDecimal("2150.00"))
                .tipo(TipoTransaccion.INGRESO)
                .categoria("NOMINA")
                .frecuencia(FrecuenciaProgramada.MENSUAL)
                .diaEjecucion(hoy.getDayOfMonth())
                .proximaEjecucion(hoy)
                .activa(true)
                .cuenta(cuenta)
                .build();

        when(transaccionProgramadaRepository.findById(reglaId)).thenReturn(Optional.of(regla));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> {
            Transaccion tx = inv.getArgument(0);
            tx.setId(UUID.randomUUID());
            return tx;
        });
        when(transaccionProgramadaRepository.save(any(TransaccionProgramada.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        int ejecutadas = programadaService.ejecutarReglaIndividual(reglaId, hoy);

        assertThat(ejecutadas).isEqualTo(1);
        assertThat(cuenta.getSaldo()).isEqualByComparingTo("3150.00");
        assertThat(regla.getUltimaEjecucion()).isEqualTo(hoy);
        assertThat(regla.getUltimoError()).isNull();

        LocalDate esperadoSiguienteMes = programadaService.calcularSiguienteEjecucion(
                FrecuenciaProgramada.MENSUAL, hoy.getDayOfMonth(), null, hoy);
        assertThat(regla.getProximaEjecucion()).isEqualTo(esperadoSiguienteMes);

        ArgumentCaptor<Transaccion> txCaptor = ArgumentCaptor.forClass(Transaccion.class);
        verify(transaccionRepository).save(txCaptor.capture());
        assertThat(txCaptor.getValue().getConcepto()).isEqualTo("Nómina mensual");
        assertThat(txCaptor.getValue().getFecha().toLocalDate()).isEqualTo(hoy);
        verify(transaccionProgramadaRepository).save(regla);
    }

    @Test
    void ejecutarReglaConSaldoInsuficienteDebeRegistrarUltimoErrorYAvanzarSinLanzarExcepcion() {
        UUID cuentaId = UUID.randomUUID();
        UUID reglaId = UUID.randomUUID();
        LocalDate hoy = LocalDate.now();

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Gastos")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("100.00"))
                .usuario(propietario)
                .build();

        TransaccionProgramada regla = TransaccionProgramada.builder()
                .id(reglaId)
                .concepto("Alquiler piso")
                .importe(new BigDecimal("850.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("HOGAR")
                .frecuencia(FrecuenciaProgramada.MENSUAL)
                .diaEjecucion(hoy.getDayOfMonth())
                .proximaEjecucion(hoy)
                .activa(true)
                .cuenta(cuenta)
                .build();

        when(transaccionProgramadaRepository.findById(reglaId)).thenReturn(Optional.of(regla));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));
        when(transaccionProgramadaRepository.save(any(TransaccionProgramada.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        int ejecutadas = programadaService.ejecutarReglaIndividual(reglaId, hoy);

        assertThat(ejecutadas).isZero();
        assertThat(cuenta.getSaldo()).isEqualByComparingTo("100.00");
        assertThat(regla.getUltimoError()).isEqualTo("Saldo insuficiente el " + hoy);
        assertThat(regla.getUltimaEjecucion()).isNull();
        assertThat(regla.getProximaEjecucion()).isAfter(hoy);
        verify(transaccionRepository, never()).save(any());
        verify(transaccionProgramadaRepository).save(regla);
    }

    @Test
    void alternarActivaDebeRechazarPorIdorSiPerteneceAOtroUsuario() {
        UUID reglaId = UUID.randomUUID();
        Cuenta cuentaPropia = Cuenta.builder()
                .id(UUID.randomUUID())
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .build();

        TransaccionProgramada regla = TransaccionProgramada.builder()
                .id(reglaId)
                .concepto("Gimnasio")
                .importe(new BigDecimal("40.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SALUD")
                .frecuencia(FrecuenciaProgramada.MENSUAL)
                .diaEjecucion(5)
                .proximaEjecucion(LocalDate.now().plusDays(2))
                .activa(true)
                .cuenta(cuentaPropia)
                .build();

        when(transaccionProgramadaRepository.findById(reglaId)).thenReturn(Optional.of(regla));

        assertThatThrownBy(() -> programadaService.alternarActiva(reglaId, otroUsuario.getId()))
                .isInstanceOf(TransaccionNoEncontradaException.class);

        verify(transaccionProgramadaRepository, never()).save(any());
    }

    @Test
    void eliminarProgramadaDebeRechazarPorIdorSiPerteneceAOtroUsuario() {
        UUID reglaId = UUID.randomUUID();
        Cuenta cuentaPropia = Cuenta.builder()
                .id(UUID.randomUUID())
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .build();

        TransaccionProgramada regla = TransaccionProgramada.builder()
                .id(reglaId)
                .concepto("Netflix")
                .importe(new BigDecimal("12.99"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUSCRIPCIONES")
                .frecuencia(FrecuenciaProgramada.MENSUAL)
                .diaEjecucion(12)
                .proximaEjecucion(LocalDate.now().plusDays(3))
                .activa(true)
                .cuenta(cuentaPropia)
                .build();

        when(transaccionProgramadaRepository.findById(reglaId)).thenReturn(Optional.of(regla));

        assertThatThrownBy(() -> programadaService.eliminarProgramada(reglaId, otroUsuario.getId()))
                .isInstanceOf(TransaccionNoEncontradaException.class);

        verify(transaccionProgramadaRepository, never()).delete(any());
    }

    @Test
    void reactivarReglaConFechaVencidaDebeRecalcularProximaEjecucionYLimpiarUltimoError() {
        UUID reglaId = UUID.randomUUID();
        LocalDate hoy = LocalDate.now();
        Cuenta cuentaPropia = Cuenta.builder()
                .id(UUID.randomUUID())
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .build();

        TransaccionProgramada regla = TransaccionProgramada.builder()
                .id(reglaId)
                .concepto("Spotify")
                .importe(new BigDecimal("10.99"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUSCRIPCIONES")
                .frecuencia(FrecuenciaProgramada.MENSUAL)
                .diaEjecucion(1)
                .proximaEjecucion(hoy.minusMonths(2))
                .activa(false)
                .ultimoError("Saldo insuficiente previo")
                .cuenta(cuentaPropia)
                .build();

        when(transaccionProgramadaRepository.findById(reglaId)).thenReturn(Optional.of(regla));
        when(transaccionProgramadaRepository.save(any(TransaccionProgramada.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        TransaccionProgramadaResponseDTO resultado = programadaService.alternarActiva(reglaId, propietario.getId());

        assertThat(resultado.activa()).isTrue();
        assertThat(resultado.ultimoError()).isNull();
        assertThat(resultado.proximaEjecucion()).isAfterOrEqualTo(hoy);
    }
}
