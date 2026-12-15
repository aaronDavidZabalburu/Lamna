#!/usr/bin/env bash
set -euo pipefail
umask 077

# ==============================================================================
# Backup automatizado de MySQL (Lamna AI) con compresión gzip y retención 14 días
# Uso: ./scripts/backup-mysql.sh
#
# Endurecido en la v3:
# - Escritura atómica: se vuelca a un .tmp y solo se renombra al nombre final
#   cuando el volcado termina bien. Un fallo a mitad ya no deja un .sql.gz
#   parcial con pinta de válido.
# - Verificación de integridad: gzip -t, tamaño no vacío y pie
#   «Dump completed» de mysqldump antes de dar el backup por bueno.
# - La contraseña no viaja en la línea de comandos (visible en la lista de
#   procesos): mysqldump la lee de MYSQL_PWD dentro del contenedor db,
#   donde ya vive en su entorno.
# - Permisos restrictivos (umask 077) y cerrojo flock para que dos backups
#   simultáneos no se pisen.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="$PROJECT_DIR/backups"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.prod.yml"
RETENTION_DAYS=14
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"

# Cerrojo anti-solape (si flock no existe, p. ej. Git Bash, se sigue sin él)
if command -v flock >/dev/null 2>&1; then
    exec 9>"$BACKUP_DIR/.backup.lock"
    if ! flock -n 9; then
        echo "[$(date -Iseconds)] Ya hay un backup en curso; salgo sin hacer nada."
        exit 0
    fi
fi

if [[ -f "$PROJECT_DIR/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$PROJECT_DIR/.env"
    set +a
fi

MYSQL_DATABASE="${MYSQL_DATABASE:-lamna_db}"

OUT_FILE="$BACKUP_DIR/lamna_${MYSQL_DATABASE}_${TIMESTAMP}.sql.gz"
TMP_FILE="${OUT_FILE}.tmp"
trap 'rm -f "$TMP_FILE"' EXIT

echo "[$(date -Iseconds)] Iniciando backup de '$MYSQL_DATABASE' -> $OUT_FILE"

# Usuario, base y contraseña se leen del entorno del propio contenedor db:
# la contraseña no sale al host ni aparece en la lista de procesos.
# --no-tablespaces: el usuario de la app no tiene privilegio PROCESS y sin
# esta opción mysqldump escupe un «Access denied» al volcar tablespaces.
docker compose -f "$COMPOSE_FILE" exec -T db sh -c \
    'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump --single-transaction --routines --triggers --quick --no-tablespaces -u"$MYSQL_USER" "$MYSQL_DATABASE"' \
    | gzip -9 > "$TMP_FILE"

# Verificación antes de publicar el archivo con su nombre definitivo
gzip -t "$TMP_FILE"
if [[ ! -s "$TMP_FILE" ]]; then
    echo "[$(date -Iseconds)] ERROR: el backup está vacío; no se guarda." >&2
    exit 1
fi
if ! gzip -dc "$TMP_FILE" | tail -c 512 | grep -q "Dump completed"; then
    echo "[$(date -Iseconds)] ERROR: falta el pie de mysqldump; volcado incompleto, no se guarda." >&2
    exit 1
fi

mv "$TMP_FILE" "$OUT_FILE"
trap - EXIT

echo "[$(date -Iseconds)] Backup completado y verificado ($(du -h "$OUT_FILE" | cut -f1))."

# Purgar copias con más de 14 días
find "$BACKUP_DIR" -type f -name "lamna_*.sql.gz" -mtime +"$RETENTION_DAYS" -print -delete

echo "[$(date -Iseconds)] Retención aplicada (${RETENTION_DAYS} días)."
