package com.lamna.shared.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * Aplica cabeceras Cache-Control deterministas para evitar que Cloudflare o iOS Safari
 * sirvan versiones antiguas de la PWA, el Service Worker o el HTML de entrada, y permite
 * caché agresiva para assets con hash inmutable de Vite.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class PwaCacheControlFilter extends OncePerRequestFilter {

    public static final String CACHE_CONTROL_NO_CACHE = "no-cache, no-store, must-revalidate";
    public static final String CACHE_CONTROL_IMMUTABLE_ASSETS = "public, max-age=31536000, immutable";
    public static final String CACHE_CONTROL_ICONS = "public, max-age=604800";

    private static final Set<String> NO_CACHE_PATHS = Set.of(
            "/",
            "/index.html",
            "/sw.js",
            "/manifest.json",
            "/login",
            "/dashboard",
            "/transactions",
            "/analytics",
            "/ai",
            "/accounts",
            "/profile"
    );

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String method = request.getMethod();
        if (HttpMethod.GET.matches(method) || HttpMethod.HEAD.matches(method)) {
            String path = normalizePath(request);

            if (!path.startsWith("/api/") && !path.equals("/api")) {
                if (NO_CACHE_PATHS.contains(path)) {
                    response.setHeader(HttpHeaders.CACHE_CONTROL, CACHE_CONTROL_NO_CACHE);
                } else if (path.startsWith("/assets/")) {
                    response.setHeader(HttpHeaders.CACHE_CONTROL, CACHE_CONTROL_IMMUTABLE_ASSETS);
                } else if (path.startsWith("/icons/") || path.equals("/favicon.svg")) {
                    response.setHeader(HttpHeaders.CACHE_CONTROL, CACHE_CONTROL_ICONS);
                }
            }
        }

        filterChain.doFilter(request, response);
    }

    private static String normalizePath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String contextPath = request.getContextPath();
        if (contextPath != null && !contextPath.isEmpty() && uri.startsWith(contextPath)) {
            uri = uri.substring(contextPath.length());
        }
        if (uri.length() > 1 && uri.endsWith("/")) {
            uri = uri.substring(0, uri.length() - 1);
        }
        return uri.isEmpty() ? "/" : uri;
    }
}
