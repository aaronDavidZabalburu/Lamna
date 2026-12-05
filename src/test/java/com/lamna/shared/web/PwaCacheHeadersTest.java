package com.lamna.shared.web;

import com.lamna.api.v1.controller.AiApiController;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.chat.routing.ModelRouter;
import com.lamna.chat.routing.TaskType;
import com.lamna.chat.service.ConversacionService;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.ia.AnalisisDocumentoService;
import com.lamna.finance.ia.AnalisisTransaccionService;
import com.lamna.finance.repository.UsuarioRepository;
import com.lamna.finance.service.CuentaService;
import com.lamna.shared.AsesorProperties;
import com.lamna.shared.SpaForwardController;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class PwaCacheHeadersTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @RestController
    static class StaticAssetsStubController {
        @GetMapping("/sw.js")
        String sw() {
            return "// sw";
        }

        @GetMapping("/manifest.json")
        String manifest() {
            return "{}";
        }

        @GetMapping("/assets/index-abc123.js")
        String asset() {
            return "console.log('ok');";
        }

        @GetMapping("/icons/icon-192.png")
        String icon() {
            return "png";
        }

        @GetMapping("/favicon.svg")
        String favicon() {
            return "<svg/>";
        }
    }

    @Test
    void debeAplicarCabecerasCacheControlCorrectasEnSwManifestLoginAssetsEIconos() throws Exception {
        MockMvc mockMvc = MockMvcBuilders
                .standaloneSetup(new SpaForwardController(), new StaticAssetsStubController())
                .addFilters(new PwaCacheControlFilter())
                .build();

        // /sw.js -> sin caché para detectar despliegues de Service Worker al instante
        mockMvc.perform(get("/sw.js"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-cache, no-store, must-revalidate"));

        // /manifest.json -> sin caché
        mockMvc.perform(get("/manifest.json"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-cache, no-store, must-revalidate"));

        // /login y rutas SPA -> HTTP 200 + forward:/index.html + sin caché
        for (String spaRoute : List.of("/", "/login", "/dashboard", "/transactions", "/analytics", "/ai", "/accounts", "/profile")) {
            mockMvc.perform(get(spaRoute))
                    .andExpect(status().isOk())
                    .andExpect(forwardedUrl("/index.html"))
                    .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-cache, no-store, must-revalidate"));
        }

        // /assets/** -> 1 año immutable
        mockMvc.perform(get("/assets/index-abc123.js"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000, immutable"));

        // /icons/** y /favicon.svg -> 7 días
        mockMvc.perform(get("/icons/icon-192.png"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "public, max-age=604800"));

        mockMvc.perform(get("/favicon.svg"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "public, max-age=604800"));
    }

    @Test
    void streamChatSseDebeIncluirCabecerasAntiBufferingParaCloudflareYCaddy() {
        Usuario ana = Usuario.builder().id(UUID.randomUUID()).email("ana@lamna.dev").nombre("Ana").build();
        when(usuarioRepository.findByEmail("ana@lamna.dev")).thenReturn(Optional.of(ana));

        ModelRouter emptyRouter = new ModelRouter(
                Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), false);
        AsesorProperties props = AsesorProperties.builder()
                .rol("asesor")
                .nombre("Lamna AI")
                .idioma("es")
                .longitudMaximaPalabras(500)
                .temasPermitidos(List.of("ahorro"))
                .systemPrompts(Map.of("asesor", "Prompt"))
                .build();

        AiApiController controller = new AiApiController(
                new CurrentUserResolver(usuarioRepository),
                emptyRouter,
                props,
                (CuentaService) null,
                (ConversacionService) null,
                (AnalisisTransaccionService) null,
                (AnalisisDocumentoService) null
        );

        OAuth2User oauth2User = new DefaultOAuth2User(
                List.of(),
                Map.of("email", "ana@lamna.dev", "name", "Ana"),
                "email"
        );
        MockHttpServletResponse response = new MockHttpServletResponse();

        controller.streamChat(oauth2User, "Hola", "conv-sse-1", TaskType.ASESOR_FINANCIERO, response)
                .collectList()
                .block();

        assertThat(response.getHeader("X-Conversation-Id")).isEqualTo("conv-sse-1");
        assertThat(response.getHeader(HttpHeaders.CACHE_CONTROL)).isEqualTo("no-cache, no-transform");
        assertThat(response.getHeader("X-Accel-Buffering")).isEqualTo("no");
    }
}
