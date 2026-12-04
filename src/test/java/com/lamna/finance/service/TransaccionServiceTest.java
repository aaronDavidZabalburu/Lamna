package com.lamna.finance.service;

import com.lamna.finance.dto.CrearTransaccionDTO;
import com.lamna.finance.dto.CrearTransferenciaDTO;
import com.lamna.finance.dto.TransaccionResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Transaccion;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.exception.FechaTransaccionInvalidaException;
import com.lamna.finance.exception.SaldoInsuficienteException;
import com.lamna.finance.exception.TransaccionNoEncontradaException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.mapper.TransaccionMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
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
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TransaccionServiceTest {

    @Mock
    private TransaccionRepository transaccionRepository;

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    private CuentaService cuentaService;
    private TransaccionService transaccionService;
    private Usuario propietario;
    private Usuario otroUsuario;

    @BeforeEach
    void setUp() {
        cuentaService = new CuentaService(cuentaRepository, usuarioRepository, new CuentaMapper());
        transaccionService = new TransaccionService(
                transaccionRepository,
                cuentaRepository,
                new TransaccionMapper(),
                cuentaService
        );
        propietario = Usuario.builder().id(UUID.randomUUID()).email("ana@lamna.dev").nombre("Ana").build();
        otroUsuario = Usuario.builder().id(UUID.randomUUID()).email("intruder@lamna.dev").nombre("Otro").build();
    }

    @Test
    void crearTransferenciaDebeAjustarSaldosEnOrdenDeterministaYGuardarDosPatas() {
        UUID idMenor = UUID.fromString("00000000-0000-0000-0000-000000000001");
        UUID idMayor = UUID.fromString("00000000-0000-0000-0000-000000000002");

        // Origen tiene UUID mayor que destino para verificar bloqueo determinista (idMenor primero)
        Cuenta cuentaOrigen = Cuenta.builder()
                .id(idMayor)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("1000.00"))
                .usuario(propietario)
                .build();

        Cuenta cuentaDestino = Cuenta.builder()
                .id(idMenor)
                .nombre("Ahorro Pareja")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(new BigDecimal("250.00"))
                .usuario(propietario)
                .build();

        CrearTransferenciaDTO dto = CrearTransferenciaDTO.builder()
                .cuentaOrigenId(idMayor)
                .cuentaDestinoId(idMenor)
                .importe(new BigDecimal("300.00"))
                .concepto("Aporte mensual")
                .fecha(LocalDate.now())
                .build();

        when(cuentaRepository.tieneAccesoUsuario(idMayor, propietario.getId())).thenReturn(true);
        when(cuentaRepository.tieneAccesoUsuario(idMenor, propietario.getId())).thenReturn(true);
        when(cuentaRepository.findByIdForUpdate(idMenor)).thenReturn(Optional.of(cuentaDestino));
        when(cuentaRepository.findByIdForUpdate(idMayor)).thenReturn(Optional.of(cuentaOrigen));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> {
            Transaccion tx = inv.getArgument(0);
            tx.setId(UUID.randomUUID());
            return tx;
        });

        List<TransaccionResponseDTO> resultado = transaccionService.crearTransferencia(propietario.getId(), dto);

        assertThat(cuentaOrigen.getSaldo()).isEqualByComparingTo("700.00");
        assertThat(cuentaDestino.getSaldo()).isEqualByComparingTo("550.00");
        assertThat(resultado).hasSize(2);
        assertThat(resultado.get(0).tipo()).isEqualTo(TipoTransaccion.TRANSFERENCIA);
        assertThat(resultado.get(1).tipo()).isEqualTo(TipoTransaccion.TRANSFERENCIA);
        assertThat(resultado.get(0).categoria()).isEqualTo("TRANSFERENCIA");
        assertThat(resultado.get(1).categoria()).isEqualTo("TRANSFERENCIA");
        assertThat(resultado.get(0).transferenciaGrupoId())
                .isNotNull()
                .isEqualTo(resultado.get(1).transferenciaGrupoId());
        assertThat(resultado.get(0).concepto()).contains("Transferencia a Ahorro Pareja").contains("Aporte mensual");
        assertThat(resultado.get(1).concepto()).contains("Transferencia desde Cuenta Nómina").contains("Aporte mensual");

        InOrder ordenBloqueo = inOrder(cuentaRepository);
        ordenBloqueo.verify(cuentaRepository).findByIdForUpdate(idMenor);
        ordenBloqueo.verify(cuentaRepository).findByIdForUpdate(idMayor);
        verify(transaccionRepository, times(2)).save(any(Transaccion.class));
    }

    @Test
    void crearTransferenciaDebeRechazarCuandoOrigenYDestinoSonLaMismaCuenta() {
        UUID cuentaId = UUID.randomUUID();
        CrearTransferenciaDTO dto = CrearTransferenciaDTO.builder()
                .cuentaOrigenId(cuentaId)
                .cuentaDestinoId(cuentaId)
                .importe(new BigDecimal("50.00"))
                .build();

        assertThatThrownBy(() -> transaccionService.crearTransferencia(propietario.getId(), dto))
                .isInstanceOf(CuentaCompartidaException.class)
                .hasMessageContaining("distintas");

        verify(cuentaRepository, never()).findByIdForUpdate(any());
        verify(transaccionRepository, never()).save(any());
    }

    @Test
    void crearTransferenciaDebeLanzarSaldoInsuficienteCuandoOrigenNoTieneSaldo() {
        UUID origenId = UUID.fromString("00000000-0000-0000-0000-000000000010");
        UUID destinoId = UUID.fromString("00000000-0000-0000-0000-000000000020");

        Cuenta cuentaOrigen = Cuenta.builder()
                .id(origenId)
                .nombre("Cuenta Diaria")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("40.00"))
                .usuario(propietario)
                .build();

        Cuenta cuentaDestino = Cuenta.builder()
                .id(destinoId)
                .nombre("Cuenta Ahorro")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("100.00"))
                .usuario(propietario)
                .build();

        CrearTransferenciaDTO dto = CrearTransferenciaDTO.builder()
                .cuentaOrigenId(origenId)
                .cuentaDestinoId(destinoId)
                .importe(new BigDecimal("150.00"))
                .build();

        when(cuentaRepository.tieneAccesoUsuario(origenId, propietario.getId())).thenReturn(true);
        when(cuentaRepository.tieneAccesoUsuario(destinoId, propietario.getId())).thenReturn(true);
        when(cuentaRepository.findByIdForUpdate(origenId)).thenReturn(Optional.of(cuentaOrigen));
        when(cuentaRepository.findByIdForUpdate(destinoId)).thenReturn(Optional.of(cuentaDestino));

        assertThatThrownBy(() -> transaccionService.crearTransferencia(propietario.getId(), dto))
                .isInstanceOf(SaldoInsuficienteException.class);

        assertThat(cuentaOrigen.getSaldo()).isEqualByComparingTo("40.00");
        assertThat(cuentaDestino.getSaldo()).isEqualByComparingTo("100.00");
        verify(cuentaRepository, never()).save(any());
        verify(transaccionRepository, never()).save(any());
    }

    @Test
    void eliminarTransaccionDeUsuarioEnTransferenciaDebeRevertirAmbasCuentasYEliminarAmbasPatas() {
        UUID origenId = UUID.fromString("00000000-0000-0000-0000-000000000030");
        UUID destinoId = UUID.fromString("00000000-0000-0000-0000-000000000040");
        UUID grupoId = UUID.randomUUID();
        UUID txSalidaId = UUID.randomUUID();
        UUID txEntradaId = UUID.randomUUID();

        Cuenta cuentaOrigen = Cuenta.builder()
                .id(origenId)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("700.00"))
                .usuario(propietario)
                .build();

        Cuenta cuentaDestino = Cuenta.builder()
                .id(destinoId)
                .nombre("Cuenta Ahorro")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("550.00"))
                .usuario(propietario)
                .build();

        Transaccion salida = Transaccion.builder()
                .id(txSalidaId)
                .concepto("Transferencia a Cuenta Ahorro")
                .importe(new BigDecimal("300.00"))
                .tipo(TipoTransaccion.TRANSFERENCIA)
                .categoria("TRANSFERENCIA")
                .transferenciaGrupoId(grupoId)
                .cuenta(cuentaOrigen)
                .build();

        Transaccion entrada = Transaccion.builder()
                .id(txEntradaId)
                .concepto("Transferencia desde Cuenta Nómina")
                .importe(new BigDecimal("300.00"))
                .tipo(TipoTransaccion.TRANSFERENCIA)
                .categoria("TRANSFERENCIA")
                .transferenciaGrupoId(grupoId)
                .cuenta(cuentaDestino)
                .build();

        when(transaccionRepository.findById(txSalidaId)).thenReturn(Optional.of(salida));
        when(transaccionRepository.findByTransferenciaGrupoId(grupoId)).thenReturn(List.of(salida, entrada));
        when(cuentaRepository.findByIdForUpdate(origenId)).thenReturn(Optional.of(cuentaOrigen));
        when(cuentaRepository.findByIdForUpdate(destinoId)).thenReturn(Optional.of(cuentaDestino));

        transaccionService.eliminarTransaccionDeUsuario(txSalidaId, propietario.getId());

        assertThat(cuentaOrigen.getSaldo()).isEqualByComparingTo("1000.00");
        assertThat(cuentaDestino.getSaldo()).isEqualByComparingTo("250.00");
        verify(cuentaRepository).save(cuentaOrigen);
        verify(cuentaRepository).save(cuentaDestino);
        verify(transaccionRepository).deleteAll(List.of(salida, entrada));
    }

    @Test
    void actualizarIngresoAGastoEnMismaCuentaDebeBajarSaldoElDobleDelImporte() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("200.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Reembolso cena")
                .importe(new BigDecimal("42.00"))
                .tipo(TipoTransaccion.INGRESO)
                .categoria("OTROS")
                .fecha(LocalDateTime.of(2026, 4, 10, 12, 0))
                .cuenta(cuenta)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaId)
                .concepto("Cena con amigos")
                .importe(new BigDecimal("42.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("RESTAURANTES")
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> inv.getArgument(0));

        TransaccionResponseDTO resultado = transaccionService.actualizarTransaccionDeUsuario(
                txId, propietario.getId(), dto);

        assertThat(cuenta.getSaldo()).isEqualByComparingTo("116.00");
        assertThat(resultado.tipo()).isEqualTo(TipoTransaccion.GASTO);
        assertThat(resultado.categoria()).isEqualTo("RESTAURANTES");
        assertThat(resultado.concepto()).isEqualTo("Cena con amigos");
        assertThat(resultado.importe()).isEqualByComparingTo("42.00");
        verify(cuentaRepository).save(cuenta);
        verify(transaccionRepository).save(existente);
    }

    @Test
    void actualizarDebeLanzarSaldoInsuficienteCuandoDejaSaldoNegativo() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Diaria")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("50.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Ingreso previo")
                .importe(new BigDecimal("42.00"))
                .tipo(TipoTransaccion.INGRESO)
                .categoria("OTROS")
                .fecha(LocalDateTime.of(2026, 4, 10, 12, 0))
                .cuenta(cuenta)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaId)
                .concepto("Gasto corregido")
                .importe(new BigDecimal("42.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("OCIO")
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        assertThatThrownBy(() -> transaccionService.actualizarTransaccionDeUsuario(txId, propietario.getId(), dto))
                .isInstanceOf(SaldoInsuficienteException.class);

        assertThat(cuenta.getSaldo()).isEqualByComparingTo("50.00");
        verify(cuentaRepository, never()).save(any());
        verify(transaccionRepository, never()).save(any());
    }

    @Test
    void actualizarMoviendoDeCuentaAACuentaBDebeAjustarAmbasCuentasEnOrdenDeterminista() {
        UUID idMenor = UUID.fromString("00000000-0000-0000-0000-000000000001");
        UUID idMayor = UUID.fromString("00000000-0000-0000-0000-000000000002");
        UUID txId = UUID.randomUUID();

        Cuenta cuentaOrigen = Cuenta.builder()
                .id(idMayor)
                .nombre("Cuenta A")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("300.00"))
                .usuario(propietario)
                .build();

        Cuenta cuentaDestino = Cuenta.builder()
                .id(idMenor)
                .nombre("Cuenta B")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Compra supermercado")
                .importe(new BigDecimal("60.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUPERMERCADO")
                .fecha(LocalDateTime.of(2026, 4, 11, 18, 0))
                .cuenta(cuentaOrigen)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(idMenor)
                .concepto("Compra semanal conjunta")
                .importe(new BigDecimal("75.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUPERMERCADO")
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(idMenor)).thenReturn(Optional.of(cuentaDestino));
        when(cuentaRepository.findByIdForUpdate(idMayor)).thenReturn(Optional.of(cuentaOrigen));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> inv.getArgument(0));

        TransaccionResponseDTO resultado = transaccionService.actualizarTransaccionDeUsuario(
                txId, propietario.getId(), dto);

        assertThat(cuentaOrigen.getSaldo()).isEqualByComparingTo("360.00");
        assertThat(cuentaDestino.getSaldo()).isEqualByComparingTo("425.00");
        assertThat(resultado.cuentaId()).isEqualTo(idMenor);
        assertThat(resultado.cuentaNombre()).isEqualTo("Cuenta B");

        InOrder ordenBloqueo = inOrder(cuentaRepository);
        ordenBloqueo.verify(cuentaRepository).findByIdForUpdate(idMenor);
        ordenBloqueo.verify(cuentaRepository).findByIdForUpdate(idMayor);
    }

    @Test
    void actualizarDebeRechazarPorIdorSiLaTransaccionPerteneceAOtroUsuario() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();

        Cuenta cuentaPropietario = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("1000.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Nómina")
                .importe(new BigDecimal("1000.00"))
                .tipo(TipoTransaccion.INGRESO)
                .categoria("NOMINA")
                .cuenta(cuentaPropietario)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaId)
                .concepto("Manipulado")
                .importe(new BigDecimal("10.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("OTROS")
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuentaPropietario));

        assertThatThrownBy(() -> transaccionService.actualizarTransaccionDeUsuario(txId, otroUsuario.getId(), dto))
                .isInstanceOf(TransaccionNoEncontradaException.class);

        verify(cuentaRepository, never()).save(any());
        verify(transaccionRepository, never()).save(any());
    }

    @Test
    void actualizarDebeRechazarPorIdorSiCuentaDestinoPerteneceAOtroUsuario() {
        UUID cuentaPropiaId = UUID.fromString("00000000-0000-0000-0000-000000000010");
        UUID cuentaAjenaId = UUID.fromString("00000000-0000-0000-0000-000000000020");
        UUID txId = UUID.randomUUID();

        Cuenta cuentaPropia = Cuenta.builder()
                .id(cuentaPropiaId)
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("400.00"))
                .usuario(propietario)
                .build();

        Cuenta cuentaAjena = Cuenta.builder()
                .id(cuentaAjenaId)
                .nombre("Cuenta Ajena")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("400.00"))
                .usuario(otroUsuario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Café")
                .importe(new BigDecimal("5.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("RESTAURANTES")
                .cuenta(cuentaPropia)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaAjenaId)
                .concepto("Café")
                .importe(new BigDecimal("5.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("RESTAURANTES")
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaPropiaId)).thenReturn(Optional.of(cuentaPropia));
        when(cuentaRepository.findByIdForUpdate(cuentaAjenaId)).thenReturn(Optional.of(cuentaAjena));

        assertThatThrownBy(() -> transaccionService.actualizarTransaccionDeUsuario(txId, propietario.getId(), dto))
                .isInstanceOf(CuentaNoEncontradaException.class);

        verify(cuentaRepository, never()).save(any());
        verify(transaccionRepository, never()).save(any());
    }

    @Test
    void eliminarTransaccionDeUsuarioDebeRechazarPorIdorSiPerteneceAOtroUsuario() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();

        Cuenta cuentaPropietario = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Compra")
                .importe(new BigDecimal("20.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUPERMERCADO")
                .cuenta(cuentaPropietario)
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuentaPropietario));

        assertThatThrownBy(() -> transaccionService.eliminarTransaccionDeUsuario(txId, otroUsuario.getId()))
                .isInstanceOf(TransaccionNoEncontradaException.class);

        verify(cuentaRepository, never()).save(any());
        verify(transaccionRepository, never()).delete(any());
    }

    @Test
    void eliminarTransaccionDeUsuarioDebeRevertirSaldoCuandoEsPropietario() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("120.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Restaurante")
                .importe(new BigDecimal("35.50"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("RESTAURANTES")
                .cuenta(cuenta)
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        transaccionService.eliminarTransaccionDeUsuario(txId, propietario.getId());

        assertThat(cuenta.getSaldo()).isEqualByComparingTo("155.50");
        verify(cuentaRepository).save(cuenta);
        verify(transaccionRepository).delete(existente);
    }

    @Test
    void crearTransaccionConFechaSeleccionadaDebeGuardarEseDiaYNoLaFechaActual() {
        UUID cuentaId = UUID.randomUUID();
        LocalDate fechaSeleccionada = LocalDate.now().minusDays(7);

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaId)
                .concepto("Compra Black Friday")
                .importe(new BigDecimal("89.90"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("ROPA")
                .fecha(fechaSeleccionada)
                .build();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> {
            Transaccion tx = inv.getArgument(0);
            tx.setId(UUID.randomUUID());
            return tx;
        });

        TransaccionResponseDTO resultado = transaccionService.crearTransaccion(dto);

        ArgumentCaptor<Transaccion> captor = ArgumentCaptor.forClass(Transaccion.class);
        verify(transaccionRepository).save(captor.capture());

        Transaccion guardada = captor.getValue();
        assertThat(guardada.getFecha()).isNotNull();
        assertThat(guardada.getFecha().toLocalDate()).isEqualTo(fechaSeleccionada);
        assertThat(resultado.fecha().toLocalDate()).isEqualTo(fechaSeleccionada);
        assertThat(cuenta.getSaldo()).isEqualByComparingTo("410.10");
    }

    @Test
    void actualizarTransaccionConNuevaFechaDebeCambiarElDiaConservandoHoraOriginal() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();
        LocalDateTime fechaOriginal = LocalDateTime.of(2026, 4, 10, 14, 35, 22);
        LocalDate nuevaFecha = LocalDate.now().minusDays(7);

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Diaria")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("300.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Supermercado")
                .importe(new BigDecimal("45.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUPERMERCADO")
                .fecha(fechaOriginal)
                .cuenta(cuenta)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaId)
                .concepto("Supermercado semanal")
                .importe(new BigDecimal("45.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("SUPERMERCADO")
                .fecha(nuevaFecha)
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> inv.getArgument(0));

        TransaccionResponseDTO resultado = transaccionService.actualizarTransaccionDeUsuario(
                txId, propietario.getId(), dto);

        LocalDateTime esperada = nuevaFecha.atTime(14, 35, 22);
        assertThat(existente.getFecha()).isEqualTo(esperada);
        assertThat(resultado.fecha()).isEqualTo(esperada);
        assertThat(cuenta.getSaldo()).isEqualByComparingTo("300.00");
        verify(transaccionRepository).save(existente);
    }

    @Test
    void actualizarTransaccionSinFechaDebeMantenerIntactaLaFechaOriginal() {
        UUID cuentaId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();
        LocalDateTime fechaOriginal = LocalDateTime.of(2026, 4, 10, 9, 15, 0);

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Diaria")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("300.00"))
                .usuario(propietario)
                .build();

        Transaccion existente = Transaccion.builder()
                .id(txId)
                .concepto("Café")
                .importe(new BigDecimal("3.50"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("RESTAURANTES")
                .fecha(fechaOriginal)
                .cuenta(cuenta)
                .build();

        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(cuentaId)
                .concepto("Café con leche")
                .importe(new BigDecimal("3.50"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("RESTAURANTES")
                .fecha(null)
                .build();

        when(transaccionRepository.findById(txId)).thenReturn(Optional.of(existente));
        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));
        when(transaccionRepository.save(any(Transaccion.class))).thenAnswer(inv -> inv.getArgument(0));

        TransaccionResponseDTO resultado = transaccionService.actualizarTransaccionDeUsuario(
                txId, propietario.getId(), dto);

        assertThat(existente.getFecha()).isEqualTo(fechaOriginal);
        assertThat(resultado.fecha()).isEqualTo(fechaOriginal);
    }

    @Test
    void crearTransaccionConFechaFuturaDebeLanzarFechaTransaccionInvalidaException() {
        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(UUID.randomUUID())
                .concepto("Compra futura")
                .importe(new BigDecimal("25.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("OCIO")
                .fecha(LocalDate.now().plusDays(1))
                .build();

        assertThatThrownBy(() -> transaccionService.crearTransaccion(dto))
                .isInstanceOf(FechaTransaccionInvalidaException.class);

        verify(cuentaRepository, never()).findByIdForUpdate(any());
        verify(transaccionRepository, never()).save(any());
    }

    @Test
    void actualizarTransaccionConFechaFuturaDebeLanzarFechaTransaccionInvalidaException() {
        CrearTransaccionDTO dto = CrearTransaccionDTO.builder()
                .cuentaId(UUID.randomUUID())
                .concepto("Movimiento futuro")
                .importe(new BigDecimal("25.00"))
                .tipo(TipoTransaccion.GASTO)
                .categoria("OCIO")
                .fecha(LocalDate.now().plusDays(3))
                .build();

        assertThatThrownBy(() -> transaccionService.actualizarTransaccionDeUsuario(
                UUID.randomUUID(), propietario.getId(), dto))
                .isInstanceOf(FechaTransaccionInvalidaException.class);

        verify(transaccionRepository, never()).findById(any());
        verify(transaccionRepository, never()).save(any());
    }
}
