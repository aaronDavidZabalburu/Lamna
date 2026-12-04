package com.lamna.finance.service;

import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.dto.CrearCategoriaDTO;
import com.lamna.finance.entity.CategoriaTransaccion;
import com.lamna.finance.entity.CategoriaUsuario;
import com.lamna.finance.entity.Cuenta;
import com.lamna.finance.entity.TipoCuenta;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.exception.CategoriaInvalidaException;
import com.lamna.finance.repository.CategoriaUsuarioRepository;
import com.lamna.finance.repository.CuentaRepository;
import com.lamna.finance.repository.TransaccionProgramadaRepository;
import com.lamna.finance.repository.TransaccionRepository;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.shared.exception.LamnaException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoriaServiceTest {

    @Mock
    private CategoriaUsuarioRepository categoriaUsuarioRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private CuentaRepository cuentaRepository;

    @Mock
    private TransaccionRepository transaccionRepository;

    @Mock
    private TransaccionProgramadaRepository transaccionProgramadaRepository;

    private CategoriaService categoriaService;
    private Usuario usuario;

    @BeforeEach
    void setUp() {
        categoriaService = new CategoriaService(
                categoriaUsuarioRepository,
                usuarioRepository,
                cuentaRepository,
                transaccionRepository,
                transaccionProgramadaRepository
        );
        usuario = Usuario.builder()
                .id(UUID.randomUUID())
                .email("ana@lamna.dev")
                .nombre("Ana")
                .build();
    }

    @Test
    @SuppressWarnings("unchecked")
    void asegurarCategoriasPorDefectoDebeSembrarOnceCategoriasCuandoUsuarioNoTieneNinguna() {
        when(categoriaUsuarioRepository.existsByUsuarioId(usuario.getId())).thenReturn(false);
        when(usuarioRepository.findById(usuario.getId())).thenReturn(Optional.of(usuario));

        categoriaService.asegurarCategoriasPorDefecto(usuario.getId());

        ArgumentCaptor<List<CategoriaUsuario>> captor = ArgumentCaptor.forClass(List.class);
        verify(categoriaUsuarioRepository).saveAll(captor.capture());

        List<CategoriaUsuario> sembradas = captor.getValue();
        assertThat(sembradas).hasSize(CategoriaTransaccion.values().length);
        assertThat(sembradas).allSatisfy(cat -> {
            assertThat(cat.isSistema()).isTrue();
            assertThat(cat.getUsuario()).isEqualTo(usuario);
            assertThat(CategoriaService.ICONOS_DISPONIBLES).contains(cat.getIcono());
        });
    }

    @Test
    void crearCategoriaPersonalizadaConIconoValidoDebeNormalizarClaveYGuardar() {
        CrearCategoriaDTO dto = CrearCategoriaDTO.builder()
                .nombre("Gimnasio & Deporte")
                .icono("fitness_center")
                .colorHex("#38bdf8")
                .build();

        when(categoriaUsuarioRepository.existsByUsuarioId(usuario.getId())).thenReturn(true);
        when(categoriaUsuarioRepository.existsByUsuarioIdAndClave(usuario.getId(), "GIMNASIO_DEPORTE"))
                .thenReturn(false);
        when(usuarioRepository.findById(usuario.getId())).thenReturn(Optional.of(usuario));
        when(categoriaUsuarioRepository.save(any(CategoriaUsuario.class))).thenAnswer(inv -> {
            CategoriaUsuario cat = inv.getArgument(0);
            cat.setId(UUID.randomUUID());
            return cat;
        });

        CategoriaResponseDTO creada = categoriaService.crearCategoria(usuario.getId(), dto);

        assertThat(creada.id()).isNotNull();
        assertThat(creada.clave()).isEqualTo("GIMNASIO_DEPORTE");
        assertThat(creada.nombre()).isEqualTo("Gimnasio & Deporte");
        assertThat(creada.icono()).isEqualTo("fitness_center");
        assertThat(creada.colorHex()).isEqualTo("#38BDF8");
        assertThat(creada.sistema()).isFalse();
    }

    @Test
    void crearCategoriaDebeRechazarDuplicadoParaMismoUsuario() {
        CrearCategoriaDTO dto = CrearCategoriaDTO.builder()
                .nombre("Gimnasio")
                .icono("fitness_center")
                .colorHex("")
                .build();

        when(categoriaUsuarioRepository.existsByUsuarioId(usuario.getId())).thenReturn(true);
        when(categoriaUsuarioRepository.existsByUsuarioIdAndClave(usuario.getId(), "GIMNASIO"))
                .thenReturn(true);

        assertThatThrownBy(() -> categoriaService.crearCategoria(usuario.getId(), dto))
                .isInstanceOf(LamnaException.class)
                .isInstanceOf(CategoriaInvalidaException.class)
                .hasMessageContaining("Ya existe");

        verify(categoriaUsuarioRepository, never()).save(any());
    }

    @Test
    void crearCategoriaDebeRechazarIconoFueraDelCatalogoPermitido() {
        CrearCategoriaDTO dto = CrearCategoriaDTO.builder()
                .nombre("Criptomonedas")
                .icono("icono_inexistente")
                .build();

        when(categoriaUsuarioRepository.existsByUsuarioId(usuario.getId())).thenReturn(true);

        assertThatThrownBy(() -> categoriaService.crearCategoria(usuario.getId(), dto))
                .isInstanceOf(CategoriaInvalidaException.class)
                .hasMessageContaining("catálogo permitido");

        verify(categoriaUsuarioRepository, never()).save(any());
    }

    @Test
    void eliminarCategoriaPersonalizadaDebeReasignarMovimientosYProgramadasAOtrosYEliminar() {
        UUID categoriaId = UUID.randomUUID();
        UUID cuentaId = UUID.randomUUID();

        CategoriaUsuario personalizada = CategoriaUsuario.builder()
                .id(categoriaId)
                .clave("GIMNASIO")
                .nombre("Gimnasio")
                .icono("fitness_center")
                .colorHex("#38BDF8")
                .sistema(false)
                .usuario(usuario)
                .build();

        Cuenta cuenta = Cuenta.builder()
                .id(cuentaId)
                .nombre("Cuenta Ana")
                .tipo(TipoCuenta.PERSONAL)
                .saldo(new BigDecimal("500.00"))
                .usuario(usuario)
                .build();

        when(categoriaUsuarioRepository.findById(categoriaId)).thenReturn(Optional.of(personalizada));
        when(cuentaRepository.findAllAccesiblesByUsuarioId(usuario.getId())).thenReturn(List.of(cuenta));
        when(transaccionRepository.reasignarCategoriaEnCuentas(List.of(cuentaId), "GIMNASIO", "OTROS")).thenReturn(3);
        when(transaccionProgramadaRepository.reasignarCategoriaEnCuentas(List.of(cuentaId), "GIMNASIO", "OTROS"))
                .thenReturn(1);

        categoriaService.eliminarCategoria(categoriaId, usuario.getId());

        verify(transaccionRepository).reasignarCategoriaEnCuentas(List.of(cuentaId), "GIMNASIO", "OTROS");
        verify(transaccionProgramadaRepository).reasignarCategoriaEnCuentas(List.of(cuentaId), "GIMNASIO", "OTROS");
        verify(categoriaUsuarioRepository).delete(personalizada);
    }

    @Test
    void eliminarCategoriaDeSistemaDebeRechazarseConCategoriaInvalidaException() {
        UUID categoriaId = UUID.randomUUID();
        CategoriaUsuario sistema = CategoriaUsuario.builder()
                .id(categoriaId)
                .clave("SUPERMERCADO")
                .nombre("Supermercado")
                .icono("shopping_cart")
                .colorHex("#38BDF8")
                .sistema(true)
                .usuario(usuario)
                .build();

        when(categoriaUsuarioRepository.findById(categoriaId)).thenReturn(Optional.of(sistema));

        assertThatThrownBy(() -> categoriaService.eliminarCategoria(categoriaId, usuario.getId()))
                .isInstanceOf(CategoriaInvalidaException.class)
                .hasMessageContaining("sistema");

        verify(categoriaUsuarioRepository, never()).delete(any());
        verify(transaccionRepository, never()).reasignarCategoriaEnCuentas(any(), any(), any());
    }
}
