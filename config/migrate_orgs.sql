USE conecta_db;

-- Migración NO destructiva + idempotente:
-- Se puede ejecutar varias veces sin errores.

-- 1) Columna organizations.owner_user_id
SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'organizations'
    AND COLUMN_NAME = 'owner_user_id'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE organizations ADD COLUMN owner_user_id INT NULL',
  'SELECT ''owner_user_id ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2) FK organizations.owner_user_id -> users.id
SET @fk_exists := (
  SELECT COUNT(*)
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'organizations'
    AND CONSTRAINT_NAME = 'fk_org_owner'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @sql := IF(@fk_exists = 0,
  'ALTER TABLE organizations ADD CONSTRAINT fk_org_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT ''fk_org_owner ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3) Columna knowledge.org_id
SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'knowledge'
    AND COLUMN_NAME = 'org_id'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE knowledge ADD COLUMN org_id INT NULL',
  'SELECT ''knowledge.org_id ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4) FK knowledge.org_id -> organizations.id
SET @fk_exists := (
  SELECT COUNT(*)
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'knowledge'
    AND CONSTRAINT_NAME = 'fk_knowledge_org'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @sql := IF(@fk_exists = 0,
  'ALTER TABLE knowledge ADD CONSTRAINT fk_knowledge_org FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE',
  'SELECT ''fk_knowledge_org ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 5) Índice para feed por org
SET @idx_exists := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'knowledge'
    AND INDEX_NAME = 'idx_knowledge_org_created'
);
SET @sql := IF(@idx_exists = 0,
  'CREATE INDEX idx_knowledge_org_created ON knowledge(org_id, created_at)',
  'SELECT ''idx_knowledge_org_created ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

