package com.lamna.finance.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Catálogo semilla de las 11 categorías base del sistema.
 * Se conserva como enum de referencia y semilla para {@link CategoriaUsuario}.
 */
@Getter
@RequiredArgsConstructor
public enum CategoriaTransaccion {
    SUPERMERCADO("Supermercado", "shopping_cart", "#38BDF8"),
    RESTAURANTES("Restaurantes", "restaurant", "#818CF8"),
    HOGAR("Hogar", "home", "#60A5FA"),
    TRANSPORTE("Transporte", "directions_car", "#2DD4BF"),
    OCIO("Ocio", "confirmation_number", "#A78BFA"),
    SALUD("Salud", "medical_services", "#34D399"),
    SUSCRIPCIONES("Suscripciones", "subscriptions", "#F472B6"),
    ROPA("Ropa", "checkroom", "#FBBF24"),
    NOMINA("Nómina", "payments", "#4ADE80"),
    AHORRO("Ahorro", "savings", "#22D3EE"),
    OTROS("Otros", "more_horiz", "#94A3B8");

    private final String nombre;
    private final String icono;
    private final String colorHex;
}
