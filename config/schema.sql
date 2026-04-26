-- ============================================================
-- CONECTA - Red de Conocimiento Activo
-- Database Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS conecta_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE conecta_db;

-- Users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT NULL,
    bio TEXT DEFAULT NULL,
    level ENUM('Principiante','Intermedio','Avanzado','Experto') DEFAULT 'Principiante',
    points INT DEFAULT 0,
    next_level_points INT DEFAULT 200,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(20) DEFAULT '#7C3AED',
    icon VARCHAR(50) DEFAULT 'tag'
);

-- Knowledge posts
CREATE TABLE IF NOT EXISTS knowledge (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    org_id INT DEFAULT NULL,
    team_id INT DEFAULT NULL,
    title VARCHAR(255) NOT NULL,
    type ENUM('Explícito','Tácito') NOT NULL,
    category_id INT,
    description TEXT NOT NULL,
    file_path VARCHAR(255) DEFAULT NULL,
    likes INT DEFAULT 0,
    comments_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- Knowledge likes
CREATE TABLE IF NOT EXISTS knowledge_likes (
    user_id INT NOT NULL,
    knowledge_id INT NOT NULL,
    PRIMARY KEY (user_id, knowledge_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (knowledge_id) REFERENCES knowledge(id) ON DELETE CASCADE
);

-- Knowledge saves
CREATE TABLE IF NOT EXISTS knowledge_saves (
    user_id INT NOT NULL,
    knowledge_id INT NOT NULL,
    PRIMARY KEY (user_id, knowledge_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (knowledge_id) REFERENCES knowledge(id) ON DELETE CASCADE
);

-- Comments
CREATE TABLE IF NOT EXISTS comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    knowledge_id INT NOT NULL,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (knowledge_id) REFERENCES knowledge(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Organizations
CREATE TABLE IF NOT EXISTS organizations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(100) DEFAULT NULL,
    description TEXT DEFAULT NULL,
    avatar VARCHAR(255) DEFAULT NULL,
    color VARCHAR(20) DEFAULT '#7C3AED',
    members_count INT DEFAULT 0,
    owner_user_id INT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE knowledge
    ADD CONSTRAINT fk_knowledge_org FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;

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

ALTER TABLE knowledge
    ADD CONSTRAINT fk_knowledge_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;

ALTER TABLE organizations
    ADD CONSTRAINT fk_org_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX idx_knowledge_org_created ON knowledge(org_id, created_at);
CREATE INDEX idx_knowledge_team_created ON knowledge(team_id, created_at);

-- Organization members
CREATE TABLE IF NOT EXISTS org_members (
    org_id INT NOT NULL,
    user_id INT NOT NULL,
    role ENUM('Líder','Administrador','Miembro') DEFAULT 'Miembro',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (org_id, user_id),
    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Practical cases
CREATE TABLE IF NOT EXISTS cases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    situation TEXT NOT NULL,
    level ENUM('Básico','Intermedio','Avanzado') DEFAULT 'Intermedio',
    points_reward INT DEFAULT 20,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Case options
CREATE TABLE IF NOT EXISTS case_options (
    id INT AUTO_INCREMENT PRIMARY KEY,
    case_id INT NOT NULL,
    option_text TEXT NOT NULL,
    is_correct TINYINT(1) DEFAULT 0,
    explanation TEXT DEFAULT NULL,
    FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
);

-- User case results
CREATE TABLE IF NOT EXISTS user_cases (
    user_id INT NOT NULL,
    case_id INT NOT NULL,
    selected_option INT DEFAULT NULL,
    is_correct TINYINT(1) DEFAULT 0,
    solved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, case_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Organization group chat messages
CREATE TABLE IF NOT EXISTS org_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_org_messages_org_created ON org_messages(org_id, created_at);

CREATE TABLE IF NOT EXISTS org_chat_reads (
    org_id INT NOT NULL,
    user_id INT NOT NULL,
    last_seen_message_id INT DEFAULT NULL,
    last_seen_at TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (org_id, user_id),
    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- SEED DATA
-- ============================================================

INSERT INTO categories (name, color, icon) VALUES
('Educación','#7C3AED','graduation-cap'),
('Tecnología','#2563EB','laptop'),
('Desarrollo social','#DC2626','heart'),
('Salud','#16A34A','heart-pulse'),
('Negocios','#D97706','briefcase'),
('Ciencia','#0891B2','flask'),
('Arte y Cultura','#DB2777','palette');

INSERT INTO organizations (name, category, description, color, members_count) VALUES
('Escuela Innovadora','Educación','Comunidad educativa que comparte metodologías innovadoras','#7C3AED',12),
('Fundación Futuro','Desarrollo social','Iniciativas sociales para el desarrollo comunitario','#DC2626',8),
('Tech Solutions','Tecnología','Profesionales de tecnología compartiendo soluciones','#2563EB',15),
('Salud para Todos','Salud','Red de profesionales de la salud','#16A34A',10);

INSERT INTO cases (title, situation, level, points_reward) VALUES
('Pérdida de información','En una organización, un empleado clave con mucha experiencia renuncia y se lleva consigo información importante que no fue documentada. ¿Qué harías?','Intermedio',20),
('Falta de comunicación','Un equipo de trabajo tiene problemas de comunicación que afectan la productividad. Los miembros no comparten sus avances y duplican esfuerzos. ¿Cuál es tu enfoque?','Básico',15),
('Resistencia al cambio','Se implementará un nuevo sistema de gestión pero los empleados se resisten al cambio. ¿Cómo gestionas la transición?','Avanzado',25),
('Gestión del conocimiento','Una startup crece rápidamente y el conocimiento está en la cabeza de pocos fundadores. ¿Cómo estructuras el conocimiento organizacional?','Intermedio',20);

INSERT INTO case_options (case_id, option_text, is_correct, explanation) VALUES
(1,'Crear un repositorio de conocimiento y documentar procesos clave.',1,'¡Excelente decisión! Aplicaste correctamente la gestión del conocimiento. Documentar y compartir información previene pérdidas y fortalece a la organización. La gestión del conocimiento es vital: capturar, compartir y reutilizar el conocimiento organizacional.'),
(1,'Capacitar a todos los empleados en gestión del conocimiento.',0,'Buena intención, pero primero se necesita documentar el conocimiento existente antes de capacitar.'),
(1,'No hacer nada, no es un problema urgente.',0,'Esta decisión puede llevar a pérdidas mayores en el futuro. El conocimiento organizacional es un activo valioso.');

-- Demo user (password: password)
INSERT INTO users (name, username, email, password_hash, level, points, next_level_points) VALUES
('Angeline Gómez','angeline','angeline@conecta.com','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','Intermedio',120,200);
