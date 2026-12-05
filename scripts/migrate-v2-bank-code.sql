-- ==============================================================================
-- Lamna AI v2 — Migración idempotente de respaldo: columna bank_code en cuentas
-- Nota: En perfil 'prod', spring.jpa.hibernate.ddl-auto=update crea esta columna
-- automáticamente al arrancar. Este script permite aplicarla manualmente antes o
-- después del despliegue sin riesgo de error si la columna ya existe (MySQL 8.0).
-- ==============================================================================

SET @col_exists := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'cuentas'
      AND COLUMN_NAME = 'bank_code'
);

SET @ddl := IF(
    @col_exists = 0,
    'ALTER TABLE cuentas ADD COLUMN bank_code VARCHAR(40) NULL AFTER saldo',
    'SELECT ''La columna cuentas.bank_code ya existe; sin cambios'' AS status'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
