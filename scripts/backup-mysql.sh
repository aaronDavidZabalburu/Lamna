#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Backup automatizado de MySQL (Lamna AI) con compresión gzip y retención 14 días
# Uso: ./scripts/backup-mysql.sh
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="$PROJECT_DIR/backups"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.prod.yml"
RETENTION_DAYS=14
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

if [[ -f "$PROJECT_DIR/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$PROJECT_DIR/.env"
    set +a
fi

MYSQL_DATABASE="${MYSQL_DATABASE:-lamna_db}"
MYSQL_USER="${MYSQL_USER:-lamna}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:?MYSQL_PASSWORD no está definida en .env o entorno}"

mkdir -p "$BACKUP_DIR"

OUT_FILE="$BACKUP_DIR/lamna_${MYSQL_DATABASE}_${TIMESTAMP}.sql.gz"

echo "[$(date -Iseconds)] Iniciando backup de '$MYSQL_DATABASE' -> $OUT_FILE"

docker compose -f "$COMPOSE_FILE" exec -T db \
    mysqldump --single-transaction --routines --triggers --quick \
    -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" \
    | gzip -9 > "$OUT_FILE"

echo "[$(date -Iseconds)] Backup completado ($(du -h "$OUT_FILE" | cut -f1))."

# Purgar copias con más de 14 días
find "$BACKUP_DIR" -type f -name "lamna_*.sql.gz" -mtime +"$RETENTION_DAYS" -print -delete

echo "[$(date -Iseconds)] Retención aplicada (${RETENTION_DAYS} días)."
