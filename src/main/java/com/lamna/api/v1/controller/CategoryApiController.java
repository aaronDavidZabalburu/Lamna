package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.CategoriesCatalogResponse;
import com.lamna.api.v1.dto.CategoryItemResponse;
import com.lamna.api.v1.dto.CreateCategoryRequest;
import com.lamna.api.v1.service.ApiV1Mapper;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.finance.dto.CategoriaResponseDTO;
import com.lamna.finance.dto.CrearCategoriaDTO;
import com.lamna.finance.entity.Usuario;
import com.lamna.finance.service.CategoriaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/categories")
@RequiredArgsConstructor
public class CategoryApiController {

    private final CurrentUserResolver currentUserResolver;
    private final CategoriaService categoriaService;
    private final ApiV1Mapper mapper;

    @GetMapping
    public ResponseEntity<CategoriesCatalogResponse> listCategories(
            @AuthenticationPrincipal OAuth2User oauth2User
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/categories para {}", usuario.getEmail());

        List<CategoryItemResponse> categories = categoriaService.listarCategorias(usuario.getId()).stream()
                .map(mapper::toCategoryItemResponse)
                .toList();
        return ResponseEntity.ok(new CategoriesCatalogResponse(categories, categoriaService.listarIconosDisponibles()));
    }

    @PostMapping
    public ResponseEntity<CategoryItemResponse> createCategory(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CreateCategoryRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/categories para {}: '{}'", usuario.getEmail(), request.name());

        CrearCategoriaDTO dto = CrearCategoriaDTO.builder()
                .nombre(request.name())
                .icono(request.icon())
                .colorHex(request.colorHex())
                .build();

        CategoriaResponseDTO created = categoriaService.crearCategoria(usuario.getId(), dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(mapper.toCategoryItemResponse(created));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCategory(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("DELETE /api/v1/categories/{} para {}", id, usuario.getEmail());

        categoriaService.eliminarCategoria(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }
}
