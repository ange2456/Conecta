# Conecta — Red de Conocimiento Activo

Plataforma web completa de gestión de conocimiento construida con **PHP, MySQL y Tailwind CSS**.

## 📁 Estructura del proyecto

```
conecta/
├── index.php          # Punto de entrada principal (SPA)
├── api.php            # API REST para todas las operaciones AJAX
├── setup.php          # Instalador de base de datos (borrar tras usar)
├── config/
│   ├── database.php   # Configuración y conexión PDO
│   └── schema.sql     # Esquema completo + datos de prueba
├── includes/
│   └── auth.php       # Autenticación, sesiones, helpers
├── pages/
│   └── landing.php    # Landing page para visitantes
└── uploads/           # Archivos adjuntos de usuarios
```

## 🚀 Instalación

### Requisitos
- PHP 8.0+
- MySQL 5.7+ / MariaDB 10.4+
- Servidor web (Apache/Nginx) o `php -S localhost:8000`
- Extensión PDO y pdo_mysql habilitadas

### Pasos

1. **Copia la carpeta** `conecta/` en tu directorio web (p.ej. `htdocs/`, `www/`, o `public_html/`).

2. **Configura la base de datos** en `config/database.php`:
   ```php
   define('DB_HOST', 'localhost');
   define('DB_USER', 'tu_usuario');
   define('DB_PASS', 'tu_contraseña');
   define('DB_NAME', 'conecta_db');
   ```

3. **Ejecuta el instalador** abriendo en tu navegador:
   ```
   http://localhost/conecta/setup.php
   ```
   Esto creará la base de datos, tablas y datos de prueba.

4. **¡Borra `setup.php`!** después de la instalación.

5. **Abre la app**:
   ```
   http://localhost/conecta/
   ```

### Desarrollo local con PHP built-in server

```bash
cd /ruta/a/conecta
php -S localhost:8000
# Abre http://localhost:8000
```

## 🔑 Credenciales de demo

| Campo | Valor |
|-------|-------|
| Email | angeline@conecta.com |
| Contraseña | password |

## ✨ Funcionalidades incluidas

| Módulo | Descripción |
|--------|-------------|
| 🔐 Auth | Registro, login, logout con sesiones PHP |
| 📰 Feed | Publicaciones de conocimiento con filtros |
| ❤️ Interacciones | Like, guardar, comentar en tiempo real (AJAX) |
| 📝 Crear conocimiento | Formulario con adjuntos, tipos y categorías |
| 🏢 Organizaciones | Listado, búsqueda y unirse a organizaciones |
| 🎮 Casos prácticos | Situaciones con opciones, puntuación y feedback |
| 👤 Perfil | Stats del usuario, publicaciones, progreso por nivel |
| 🔔 Notificaciones | Panel de notificaciones del usuario |
| 🔍 Búsqueda | Búsqueda por texto y tipo de conocimiento |

## 🛠️ Tecnologías

- **Backend**: PHP 8 con PDO (consultas preparadas, sin SQL injection)
- **Base de datos**: MySQL con foreign keys y índices
- **Frontend**: Tailwind CSS CDN + Vanilla JS (SPA sin frameworks)
- **Iconos**: Font Awesome 6
- **Fuentes**: Plus Jakarta Sans + Sora (Google Fonts)

## 🔒 Seguridad incluida

- Passwords hasheados con `password_hash()` (bcrypt)
- Consultas preparadas con PDO (prevención SQL injection)
- `htmlspecialchars()` en todas las salidas
- Verificación de sesión en endpoints protegidos
- Extensión de archivos controlada en uploads
