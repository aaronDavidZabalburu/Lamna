# 🦈 Lamna — Asesor Financiero Personal y de Pareja con IA

**Lamna** es una aplicación web desarrollada con **Spring Boot 3.4** y **Spring AI** diseñada para la gestión inteligente de finanzas personales y en pareja. Combina el control de cuentas individuales y conjuntas, presupuestos y transacciones con un asistente financiero conversacional y un categorizador automático de gastos basados en Inteligencia Artificial Generativa (con soporte híbrido para modelos locales mediante **Ollama** y en la nube mediante **Google Gemini**).

---

## 🚀 Características Principales

- **Gestión Financiera Personal y en Pareja**: Control de ahorro, presupuestos, cuentas conjuntas, categorización de movimientos e inversión.
- **Asesor Financiero IA (`Lamna AI`)**: Asistente conversacional con *System Prompts* especializados, acotación temática, protección de datos sensibles y preguntas de seguimiento.
- **Categorización Inteligente de Transacciones**: Clasificación automática de gastos razonando paso a paso el concepto de cada movimiento.
- **Arquitectura Multi-Modelo (Spring AI)**:
  - Perfil `local`: Inferencia con **Ollama** (`llama3.1:8b-instruct-q8_0`).
  - Perfil `gemini`: Inferencia con **Google GenAI** (`gemini-2.5-flash`).
- **Seguridad con OAuth2**: Autenticación integrada con Google OAuth2 y Spring Security 6.
- **Interfaz Moderna**: Vistas renderizadas en servidor con **Thymeleaf** y estilizadas con **Tailwind CSS** (estética Material 3 / Dark Mode), combinadas con endpoints asíncronos/SSE para el chat IA.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Lenguaje** | Java 21 |
| **Framework Base** | Spring Boot 3.4.x |
| **Inteligencia Artificial** | Spring AI (`spring-ai-starter-model-ollama`, `spring-ai-starter-model-google-genai`) |
| **Persistencia** | Spring Data JPA / Hibernate + MySQL 8.0.35 (Docker) |
| **Seguridad** | Spring Security 6 + OAuth2 Client (Google) |
| **Vistas (SSR)** | Thymeleaf + `thymeleaf-extras-springsecurity6` + Tailwind CSS |
| **Productividad y Validación** | Project Lombok + Jakarta Bean Validation |
| **Construcción** | Apache Maven |

---

## 📂 Estructura del Proyecto

El código fuente sigue una organización modular bajo el paquete raíz `com.lamna`:

```text
Lamna/
├── docker-compose.yml               # Contenedor MySQL 8.0.35 (puerto 3307:3306)
├── lombok.config                    # Configuración de anotaciones copiables (@Qualifier)
├── pom.xml                          # Gestión de dependencias y BOM de Spring AI
└── src/main/
    ├── java/com/lamna/
    │   ├── LamnaApplication.java    # Punto de entrada (@ConfigurationPropertiesScan)
    │   ├── shared/                  # Propiedades globales, utilidades y endpoints transversales
    │   ├── security/                # Configuración de Spring Security y OAuth2
    │   ├── finance/                 # Dominio financiero (Cuentas, Transacciones, Presupuestos)
    │   └── chat/                    # Motor de IA, enrutamiento de modelos y controladores del chat
    └── resources/
        ├── application.yml          # Configuración multi-perfil (default, local, gemini)
        ├── static/                  # Recursos estáticos
        └── templates/               # Plantillas Thymeleaf (Material 3 / Dark Mode)
```

---

## 📏 Convenciones de Arquitectura

1. **Uso estricto de Lombok**:
   - **Entidades JPA**: Uso exclusivo de `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor` y `@Builder` (nunca `@Data` para evitar referencias circulares en relaciones bidireccionales).
   - **Servicios, Controladores y Componentes**: Inyección por constructor mediante `@RequiredArgsConstructor` (campos `private final`) y trazabilidad con `@Slf4j`.
   - **Soporte de `@Qualifier`**: Configurado en `lombok.config` para propagar clasificadores de Spring al constructor generado.
2. **DTOs y Configuración Tipada**: Implementados como `record` de Java inmutables validados con Jakarta Bean Validation (`@NotBlank`, `@Positive`, `@NotEmpty`, `@Size`, `@Valid`).
3. **Idioma**:
   - Dominio financiero y variables de negocio en **español** (`Cuenta`, `Transaccion`, `AsesorProperties`).
   - Infraestructura técnica en **inglés** (`SecurityConfig`, `ModelRouter`, `TaskType`, `GlobalExceptionHandler`).

---

## ⚙️ Requisitos Previos y Puesta en Marcha

### 1. Requisitos
- **JDK 21** o superior
- **Maven 3.9+**
- **Docker** y **Docker Compose**

### 2. Levantar la Base de Datos (MySQL)
En la raíz del proyecto, inicia el contenedor de MySQL:

```bash
docker compose up -d
```

- **Host / Puerto**: `localhost:3307` (mapeado al `3306` interno)
- **Base de datos**: `lamna_db`
- **Usuario**: `lamna_user`
- **Contraseña**: `lamna_password`

### 3. Variables de Entorno Opcionales
Puedes definir las siguientes variables de entorno según las integraciones que vayas a utilizar:

| Variable | Descripción |
| :--- | :--- |
| `GOOGLE_CLIENT_ID_LAMNA` | Client ID de Google Cloud Console para login OAuth2 |
| `GOOGLE_CLIENT_SECRET_LAMNA` | Client Secret de Google Cloud Console para login OAuth2 |
| `GEMINI_API_KEY` | API Key de Google AI Studio (requerida si se activa el perfil `gemini`) |

### 4. Ejecutar la Aplicación

Con el perfil por defecto (`local` — MySQL + Ollama):

```bash
mvn spring-boot:run
```

Para activar simultáneamente el perfil `gemini`:

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=local,gemini
```

---

## 🔌 Endpoints de Verificación

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/info` | Público | Devuelve las propiedades cargadas en `LamnaProperties` y `AsesorProperties` |
