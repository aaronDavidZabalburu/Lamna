<div align="center">
  <img src="frontend/public/icons/logo-transparente.svg" alt="Lamna AI Logo" width="96" height="96" />
  <h1>Lamna AI</h1>
  <p><strong>Asesor financiero personal y en pareja con Inteligencia Artificial · Mobile-First PWA</strong></p>

  <p>
    <a href="https://lamnapp.com"><img src="https://img.shields.io/badge/Producción-lamnapp.com-6D28D9?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Lamna en producción" /></a>
    <img src="https://img.shields.io/badge/Release-v3.0.0-241047?style=for-the-badge" alt="Release v3.0.0" />
    <img src="https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring_Boot-3.4-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot 3.4" />
    <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/Docker-Multi--Arch-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Multi-Arch" />
  </p>

  <p><em>Construida con Inteligencia Artificial · Orquestada por un estudiante de 2º DAW</em></p>
</div>

---

**Lamna AI** es una aplicación web progresiva (**PWA**) *mobile-first* construida con **Spring Boot 3.4**, **Spring AI** y **React 19** para gestionar finanzas personales y en pareja de forma limpia, rápida y privada. Combina cuentas individuales y compartidas, catálogo visual de bancos de España y banca online, analítica interactiva y un asistente financiero con IA generativa (enrutamiento híbrido entre **Ollama** en local y **Google Gemini** en producción).

🌐 **App en producción:** [https://lamnapp.com](https://lamnapp.com)

---

## 🚀 Características Principales (`v3.0.0`)

- **Experiencia Mobile-First e Instalable (PWA):** Diseñada para usarse con una sola mano en **iOS y Android** con estética **Material Design 3 (Google Pixel)**, modo claro/oscuro por elevación tonal, navegación inferior con botón central `+` (*Bottom Sheets* táctiles), modo privacidad de saldos (`•••• €`), protección ante salida accidental y correcciones específicas para Safari en iPhone (*safe-area* y anti-zoom).
- **Gestión Personal y en Pareja:** Cuentas individuales y compartidas mediante códigos de invitación (`LMN`), transferencias entre cuentas con bloqueo pesimista determinista, control anti-IDOR y categorías personalizadas con iconos y colores.
- **Registro exprés y cola sin conexión** (v3): repetir el último gasto en un toque, conceptos frecuentes, categoría sugerida desde tu historial, categorías nuevas desde el propio selector y movimientos que se guardan en el dispositivo si no hay red y se sincronizan solos.
- **Dashboard «¿Cómo voy este mes?»:** Tarjeta de ritmo que compara el porcentaje de ingresos gastado con el porcentaje de mes transcurrido, con gasto medio diario y proyección de cierre, sobre un kit visual propio de tarjetas y botones con micro-interacciones.
- **Catálogo de 38 Bancos de España y Banca Online:** Identificación visual con los logotipos oficiales de cada entidad, empaquetados en local (`frontend/public/icons/banks/`) para funcionar sin conexión y sin llamadas a terceros: entidades tradicionales (BBVA, Santander, CaixaBank, Sabadell, Kutxabank, Bankinter, Unicaja, Abanca, Ibercaja...) y banca online/inversión (Revolut, Trade Republic, ING, N26, Wise, PayPal...). Los logotipos pertenecen a sus respectivos propietarios y solo se usan para identificar las cuentas del usuario.
- **Asesor Financiero IA con Streaming SSE (`Lamna AI`):**
  - Chat conversacional con historial persistente y respuestas en tiempo real vía **Server-Sent Events** (`text/event-stream`).
  - **Categorización automática** de gastos a partir del concepto.
  - **Escaneo de tickets y documentos (imagen/PDF)** para extraer importe, concepto, categoría y fecha y precargar el movimiento en un toque.
  - **Enrutamiento Multi-Modelo (`ModelRouter`):** soporte para **Ollama** (`llama3.1`) en desarrollo local y fallback automático a **Google Gemini** (`gemini-2.5-flash`) en producción.
- **Recurrentes, CSV y resumen mensual** (v3): pantalla de gastos e ingresos programados con su coste fijo mensual, exportación a CSV con los filtros puestos y resumen del mes frente al anterior compartible.
- **Analítica Visual Interactiva:** Evolución temporal (`Semana` / `Mes` / `Año`), gráfico de barras, desglose donut por categorías y cálculo de tasa de ahorro mensual (cargados bajo demanda mediante *code-splitting*).
- **Landing Page Interactiva:** Presentación pública con animaciones ligadas al scroll (*parallax* con `Motion` + `Lenis`) y redirección automática al dashboard si la sesión ya está activa.
- **Seguridad BFF (Backend for Frontend):** Autenticación con **Google OAuth 2.0** basada en cookies de sesión seguras (`HttpOnly`, `Secure`, `SameSite=Lax`), protección **CSRF para SPA** (`XSRF-TOKEN`) y política estricta de `Cache-Control` para PWA y Cloudflare.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Java 21 · Spring Boot 3.4 · Spring Security 6 (OAuth2 BFF + SPA CSRF) · Spring Data JPA / Hibernate |
| **Inteligencia Artificial** | Spring AI (`spring-ai-starter-model-google-genai`, `spring-ai-starter-model-ollama`) · SSE Streaming |
| **Frontend (SPA / PWA)** | React 19 · TypeScript 5.8 · Vite 6 · Tailwind CSS v4 · React Router 7 · TanStack Query 5 |
| **UI, Movimiento y Gráficos** | Identidad violeta oscuro + lavanda, lenguaje oscuro premium (una tarjeta protagonista por pantalla) y tipografía Roboto · Kit de componentes propio (Button/Card/Chip/ProgressBar con `class-variance-authority` + `clsx` + `tailwind-merge`) · Motion · Vaul (Bottom Sheets) · Recharts 3 · NumberFlow · Lenis · Sonner |
| **Base de Datos** | MySQL 8.0 (Docker con volumen persistente) |
| **Infraestructura y Despliegue** | Docker Multi-Stage (`x86_64` y `ARM64`) · Cloudflare Tunnel (`tunnel`) · Caddy 2.8 (`vps`) |
| **Build y Calidad** | Apache Maven 3.9 · Lombok · Jakarta Bean Validation · JUnit 5 / Mockito / MockMvc |

---

## 📂 Estructura del Proyecto

```text
Lamna/
├── Dockerfile                       # Build multi-stage: Node 22 -> Maven (Java 21) -> JRE Alpine (x86_64/ARM64)
├── docker-compose.yml               # MySQL 8.0 para desarrollo local (puerto 3307:3306)
├── docker-compose.prod.yml          # Stack producción con perfiles 'tunnel' (Cloudflare) y 'vps' (Caddy)
├── Caddyfile                        # Proxy inverso HTTPS automático con soporte SSE para VPS
├── .env.example                     # Plantilla documentada de variables de entorno
├── lombok.config                    # Propagación de @Qualifier en constructores Lombok
├── pom.xml                          # Dependencias Spring Boot + Spring AI
├── scripts/
│   ├── backup-mysql.sh              # Volcados mysqldump comprimidos con retención de 14 días
│   └── migrate-v2-bank-code.sql     # Migración SQL idempotente para cuentas.bank_code
├── frontend/                        # SPA React 19 + TypeScript + Tailwind v4 + PWA
│   ├── public/                      # manifest.json, sw.js, favicon.svg e iconos PWA (PNG/SVG)
│   └── src/
│       ├── api/                     # Cliente HTTP tipado (CSRF automático, SSE y multipart)
│       ├── components/              # AppShell, QuickActionSheet, BankLogo, BankPicker, InstallPwaBanner...
│       ├── context/                 # ThemeContext (Claro/Oscuro/Sistema) y PrivacyContext
│       ├── hooks/                   # useAuth, useBackExitGuard
│       ├── pages/                   # Landing, Dashboard, Transactions, Analytics, Ai, Accounts, Profile
│       └── styles/                  # Tokens sólidos Material Design 3 y ergonomía iOS Safari
└── src/main/
    ├── java/com/lamna/
    │   ├── LamnaApplication.java    # Punto de entrada (@ConfigurationPropertiesScan)
    │   ├── api/v1/                  # Capa REST v2 (controladores, servicios, DTOs Java Record)
    │   ├── finance/                 # Dominio financiero, BankCatalog (38 bancos), servicios y repositorios
    │   ├── chat/                    # ModelRouter (Gemini/Ollama), conversaciones, análisis de tickets y SSE
    │   ├── security/                # Spring Security 6, Google OAuth2 y CSRF compatible con SPA
    │   └── shared/                  # SpaForwardController, PwaCacheControlFilter y GlobalExceptionHandler
    └── resources/
        ├── application.yml          # Configuración base y perfiles de desarrollo
        └── application-prod.yml     # Perfil producción (proxy inverso, cookies seguras, solo Gemini)
```

---

## 📏 Convenciones de Arquitectura

1. **Patrón BFF sin JWT en `localStorage`:** El frontend y la API comparten dominio (`lamnapp.com`); la sesión se gestiona en servidor mediante cookies `HttpOnly` + protección CSRF (`CookieCsrfTokenRepository` + `SpaCsrfTokenRequestHandler`).
2. **DTOs inmutables y errores unificados:** Toda la capa `/api/v1/**` usa `record` de Java validados con Jakarta Bean Validation y nunca expone entidades JPA. Los errores devuelven un esquema JSON uniforme (`timestamp`, `status`, `error`, `message`, `path`, `fieldErrors`).
3. **Uso estricto de Lombok:**
   - **Entidades JPA:** `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor` y `@Builder` (sin `@Data` para evitar recursión en relaciones bidireccionales).
   - **Servicios y Controladores:** Inyección por constructor con `@RequiredArgsConstructor` y logs con `@Slf4j`.
4. **Convención de idioma:** Dominio de negocio en español (`Cuenta`, `Transaccion`, `CategoriaUsuario`) e infraestructura técnica/API v1 en inglés (`SecurityConfig`, `ModelRouter`, `BankCatalog`, `ApiV1Mapper`).

---

## ⚙️ Puesta en Marcha

### 1. Requisitos
- **JDK 21+** y **Maven 3.9+**
- **Node.js 22+** (solo para desarrollo frontend local)
- **Docker** y **Docker Compose**

### 2. Variables de Entorno
Copia `.env.example` a `.env` en la raíz del proyecto y completa tus credenciales (nunca subas `.env` al repositorio):

| Variable | Uso |
| :--- | :--- |
| `GOOGLE_CLIENT_ID` | Client ID de Google Cloud Console (OAuth 2.0) |
| `GOOGLE_CLIENT_SECRET` | Client Secret de Google Cloud Console (OAuth 2.0) |
| `GEMINI_API_KEY` | API Key de Google AI Studio (`gemini-2.5-flash`) |
| `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_ROOT_PASSWORD` | Credenciales del contenedor MySQL 8.0 en producción |
| `CLOUDFLARE_TUNNEL_TOKEN` | Token de Cloudflare Zero Trust (solo perfil `tunnel`) |

### 3. Desarrollo Local (Backend + Frontend con Hot Reload)

1. **Levantar MySQL local (`localhost:3307`):**
   ```bash
   docker compose up -d
   ```
2. **Arrancar el backend Spring Boot (`http://localhost:8080`):**
   ```bash
   mvn spring-boot:run
   # Con Gemini activo junto al perfil local:
   mvn spring-boot:run -Dspring-boot.run.profiles=local,gemini
   ```
3. **Arrancar el frontend Vite (`http://localhost:5173`, con proxy automático a `:8080`):**
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

### 4. Despliegue en Producción (Docker Multi-Stage)

- **Con Cloudflare Tunnel:**
  ```bash
  docker compose -f docker-compose.prod.yml --profile tunnel up -d --build
  ```
- **En VPS con HTTPS automático vía Caddy (Oracle Cloud / Linux):**
  ```bash
  docker compose -f docker-compose.prod.yml --profile vps up -d --build
  ```

---

## 🔌 Resumen de la API REST (`/api/v1`)

Todas las rutas bajo `/api/v1/**` (excepto lectura pública donde corresponda) requieren sesión válida y devuelven `401 Unauthorized` en JSON si no hay sesión activa.

| Grupo | Endpoints principales | Descripción |
| :--- | :--- | :--- |
| **Autenticación** | `GET /api/v1/auth/me` · `POST /api/v1/auth/logout` | Estado de sesión actual y cierre limpio de sesión |
| **Bancos** | `GET /api/v1/banks` | Catálogo de 38 bancos de España, banca online e inversión |
| **Dashboard** | `GET /api/v1/dashboard` | Balance total, métricas mensuales, cuentas y últimos movimientos |
| **Cuentas** | `GET/POST/PUT/DELETE /api/v1/accounts` · `POST /join` · `POST /{id}/leave` | CRUD de cuentas (con `bankCode`) y gestión de cuentas compartidas |
| **Movimientos** | `GET/POST/PUT/DELETE /api/v1/transactions` · `POST /transfers` · `POST /bulk` | Movimientos paginados/filtrables, transferencias e importación de extractos en lote |
| **Recurrentes** | `GET/POST /api/v1/recurring` · `PATCH /{id}/toggle` · `DELETE /{id}` | Gastos e ingresos programados (semanal, mensual, anual) |
| **Presupuestos** | `GET/PUT /api/v1/budgets` · `DELETE /{category}` | Límites mensuales suaves por categoría con gasto del mes |
| **Metas de ahorro** | `GET/POST /api/v1/goals` · `PATCH /{id}/contribute` · `DELETE /{id}` | Objetivos de ahorro con progreso y aportaciones |
| **Analítica** | `GET /api/v1/analytics?period=week\|month\|year` | Desglose por categoría, evolución temporal y tasa de ahorro |
| **Categorías** | `GET/POST/DELETE /api/v1/categories` | Categorías del sistema y personalizadas del usuario |
| **Asistente IA** | `POST /api/v1/ai/chat` · `GET /chat/stream` · `POST /categorize` · `POST /documents/analyze` · `/conversations` | Chat SSE con `ModelRouter`, autocategorización y escaneo de tickets/PDF |
| **Diagnóstico** | `GET /api/info` | Propiedades activas de configuración de la aplicación |

---

## 🗺️ Hoja de Ruta

- **`v3.0` (diciembre 2026, completada):** Identidad violeta oscuro + lavanda en toda la app con transiciones entre páginas, dashboard «¿cómo voy este mes?», registro exprés con cola sin conexión, categorías desde el selector, logotipos oficiales de bancos, recurrentes, presupuestos suaves, metas de ahorro, exportar a CSV, resumen mensual compartible e importador de extractos bancarios (CSV/Excel/PDF). Correcciones de uso real: porcentaje de variación con base casi cero y backup de MySQL endurecido y verificado.
- **`v3.x` (siguiente):** Avisos proactivos de la IA (presupuestos al límite, gastos inusuales, recurrentes próximos).
- **`v4.0` (idea):** Grupos temporales tipo Tricount para viajes con amigos, con balances entre participantes.
- **Infraestructura 24/7:** Migración del stack Docker al perfil `vps` con Caddy en instancia ARM64 de Oracle Cloud (`EU-MADRID`).
