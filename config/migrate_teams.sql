USE conecta_db;

-- Equipos dentro de organizaciones + publicaciones por equipo
-- Migración idempotente: se puede ejecutar varias veces.

CREATE TABLE IF NOT EXISTS teams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  org_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT DEFAULT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id INT NOT NULL,
  user_id INT NOT NULL,
  role ENUM('Líder','Miembro') DEFAULT 'Miembro',
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (team_id, user_id),
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Columna knowledge.team_id
SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'knowledge'
    AND COLUMN_NAME = 'team_id'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE knowledge ADD COLUMN team_id INT NULL',
  'SELECT ''knowledge.team_id ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- FK knowledge.team_id -> teams.id
SET @fk_exists := (
  SELECT COUNT(*)
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'knowledge'
    AND CONSTRAINT_NAME = 'fk_knowledge_team'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @sql := IF(@fk_exists = 0,
  'ALTER TABLE knowledge ADD CONSTRAINT fk_knowledge_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL',
  'SELECT ''fk_knowledge_team ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Índice para feed por equipo
SET @idx_exists := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'knowledge'
    AND INDEX_NAME = 'idx_knowledge_team_created'
);
SET @sql := IF(@idx_exists = 0,
  'CREATE INDEX idx_knowledge_team_created ON knowledge(team_id, created_at)',
  'SELECT ''idx_knowledge_team_created ya existe''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

