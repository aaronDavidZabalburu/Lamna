package com.lamna.finance.service;

import com.lamna.finance.dto.CrearCuentaDTO;
import com.lamna.finance.dto.CuentaResponseDTO;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CuentaCompartidaException;
import com.lamna.finance.exception.CuentaNoEncontradaException;
import com.lamna.finance.mapper.CuentaMapper;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CuentaServiceTest {

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    private CuentaService cuentaService;

    @BeforeEach
    void setUp() {
        cuentaService = new CuentaService(cuentaRepository, usuarioRepository, new CuentaMapper());
    }

    @Test
    void eliminarCuentaDeUsuarioDebeEliminarCuandoPerteneceAlPropietario() {
        UUID usuarioId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(usuarioId).email("ana@lamna.dev").nombre("Ana").build();
        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Nómina")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("1500.00"))
                .usuario(propietario)
                .build();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        cuentaService.eliminarCuentaDeUsuario(cuentaId, usuarioId);

        verify(cuentaRepository).findByIdForUpdate(cuentaId);
        verify(cuentaRepository).delete(cuenta);
    }

    @Test
    void eliminarCuentaDeUsuarioDebeRechazarPorIdorSiPerteneceAOtroUsuario() {
        UUID propietarioId = UUID.randomUUID();
        UUID atacanteId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Ahorro Privado")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("4000.00"))
                .usuario(propietario)
                .build();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        assertThatThrownBy(() -> cuentaService.eliminarCuentaDeUsuario(cuentaId, atacanteId))
                .isInstanceOf(CuentaNoEncontradaException.class)
                .hasMessageContaining(cuentaId.toString());

        verify(cuentaRepository, never()).delete(any());
    }

    @Test
    void eliminarCuentaDeUsuarioDebeLanzarCuentaNoEncontradaCuandoNoExiste() {
        UUID usuarioId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cuentaService.eliminarCuentaDeUsuario(cuentaId, usuarioId))
                .isInstanceOf(CuentaNoEncontradaException.class)
                .hasMessageContaining(cuentaId.toString());

        verify(cuentaRepository, never()).delete(any());
    }

    @Test
    void crearCuentaConjuntaDebeGenerarCodigoLmnUnico() {
        UUID propietarioId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        CrearCuentaDTO dto = CrearCuentaDTO.builder()
                .nombre("Gastos Piso")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(new BigDecimal("800.00"))
                .build();

        when(usuarioRepository.findById(propietarioId)).thenReturn(Optional.of(propietario));
        when(cuentaRepository.existsByCodigoInvitacion(anyString())).thenReturn(false);
        when(cuentaRepository.save(any(Cuenta.class))).thenAnswer(inv -> {
            Cuenta c = inv.getArgument(0);
            c.setId(UUID.randomUUID());
            return c;
        });

        CuentaResponseDTO resultado = cuentaService.crearCuenta(dto, propietarioId);

        assertThat(resultado.codigoInvitacion()).matches("^LMN-[A-HJ-NP-Z2-9]{6}$");
        assertThat(resultado.esPropietario()).isTrue();
        assertThat(resultado.participantes()).containsExactly("Ana");
    }

    @Test
    void crearCuentaPersonalNoDebeGenerarCodigoInvitacion() {
        UUID propietarioId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        CrearCuentaDTO dto = CrearCuentaDTO.builder()
                .nombre("Ahorro")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("300.00"))
                .build();

        when(usuarioRepository.findById(propietarioId)).thenReturn(Optional.of(propietario));
        when(cuentaRepository.save(any(Cuenta.class))).thenAnswer(inv -> {
            Cuenta c = inv.getArgument(0);
            c.setId(UUID.randomUUID());
            return c;
        });

        CuentaResponseDTO resultado = cuentaService.crearCuenta(dto, propietarioId);

        assertThat(resultado.codigoInvitacion()).isNull();
        verify(cuentaRepository, never()).existsByCodigoInvitacion(anyString());
    }

    @Test
    void unirseACuentaPorCodigoDebeVincularSegundoMiembro() {
        UUID propietarioId = UUID.randomUUID();
        UUID miembroId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        Usuario miembro = Usuario.builder().id(miembroId).email("luis@lamna.dev").nombre("Luis").build();
        Cuenta cuenta = Cuenta.builder()
                .id(UUID.randomUUID())
                .nombre("Hogar")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(new BigDecimal("1200.00"))
                .usuario(propietario)
                .codigoInvitacion("LMN-8F3K2P")
                .miembros(new HashSet<>())
                .build();

        when(cuentaRepository.findByCodigoInvitacion("LMN-8F3K2P")).thenReturn(Optional.of(cuenta));
        when(usuarioRepository.findById(miembroId)).thenReturn(Optional.of(miembro));
        when(cuentaRepository.save(any(Cuenta.class))).thenAnswer(inv -> inv.getArgument(0));

        CuentaResponseDTO resultado = cuentaService.unirseACuentaPorCodigo("  lmn-8f3k2p ", miembroId);

        assertThat(resultado.esPropietario()).isFalse();
        assertThat(resultado.participantes()).containsExactly("Ana", "Luis");
        assertThat(cuenta.getMiembros()).hasSize(1);
    }

    @Test
    void unirseACuentaPorCodigoDebeRechazarCodigoInvalidoODuplicado() {
        UUID propietarioId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        Cuenta cuenta = Cuenta.builder()
                .id(UUID.randomUUID())
                .nombre("Hogar")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(BigDecimal.ZERO)
                .usuario(propietario)
                .codigoInvitacion("LMN-9A2B3C")
                .miembros(new HashSet<>())
                .build();

        when(cuentaRepository.findByCodigoInvitacion("LMN-XXXXXX")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> cuentaService.unirseACuentaPorCodigo("LMN-XXXXXX", propietarioId))
                .isInstanceOf(CuentaCompartidaException.class);

        when(cuentaRepository.findByCodigoInvitacion("LMN-9A2B3C")).thenReturn(Optional.of(cuenta));
        when(usuarioRepository.findById(propietarioId)).thenReturn(Optional.of(propietario));
        assertThatThrownBy(() -> cuentaService.unirseACuentaPorCodigo("LMN-9A2B3C", propietarioId))
                .isInstanceOf(CuentaCompartidaException.class)
                .hasMessageContaining("Ya formas parte");
    }

    @Test
    void salirDeCuentaConjuntaDebeDesvincularMiembroYRechazarPropietarioOAjeno() {
        UUID propietarioId = UUID.randomUUID();
        UUID miembroId = UUID.randomUUID();
        UUID ajenoId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();
        Usuario propietario = Usuario.builder().id(propietarioId).email("ana@lamna.dev").nombre("Ana").build();
        Usuario miembro = Usuario.builder().id(miembroId).email("luis@lamna.dev").nombre("Luis").build();
        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Hogar")
                .tipo(TipoCuenta.CONJUNTA)
                .saldo(new BigDecimal("500.00"))
                .usuario(propietario)
                .codigoInvitacion("LMN-7C8D9E")
                .miembros(new HashSet<>(Set.of(miembro)))
                .build();

        when(cuentaRepository.findByIdForUpdate(cuentaId)).thenReturn(Optional.of(cuenta));

        // El creador no puede salir: debe eliminar la cuenta
        assertThatThrownBy(() -> cuentaService.salirDeCuentaConjunta(cuentaId, propietarioId))
                .isInstanceOf(CuentaCompartidaException.class);

        // Un usuario ajeno recibe 404 por protección IDOR
        assertThatThrownBy(() -> cuentaService.salirDeCuentaConjunta(cuentaId, ajenoId))
                .isInstanceOf(CuentaNoEncontradaException.class);

        // El miembro invitado se desvincula correctamente
        cuentaService.salirDeCuentaConjunta(cuentaId, miembroId);
        assertThat(cuenta.getMiembros()).isEmpty();
        verify(cuentaRepository).save(cuenta);
    }
}
