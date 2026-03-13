import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('iglesia.db');

export const initDatabase = async () => {
    try {
        await db.execAsync(`
            PRAGMA foreign_keys = ON;
            
            -- Tabla para manejar los datos del usuario
            CREATE TABLE IF NOT EXISTS user (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL,
                apellido VARCHAR(50) NOT NULL
            );

            -- Tabla para manejar las categorías de miembros (ej. niños, jóvenes, adultos)
            CREATE TABLE IF NOT EXISTS categorias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL UNIQUE,
                descripcion TEXT
            );

            -- Tabla para manejar las condiciones de puntuaciones del miembro (ej. activo, pasivo, critico)
            CREATE TABLE IF NOT EXISTS condiciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL UNIQUE,
                descripcion TEXT
            );

            -- Tabla para manejar las actividades (ej. culto, escuela dominical, reunión de jóvenes)
            CREATE TABLE IF NOT EXISTS actividades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                id_categoria INTEGER NOT NULL,
                fecha DATE NOT NULL,
                hora TIME NOT NULL,
                descripcion TEXT,
                FOREIGN KEY (id_categoria) REFERENCES categorias(id) ON DELETE CASCADE
            );

            -- Tabla principal para manejar los miembros de la iglesia
            CREATE TABLE IF NOT EXISTS miembros (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL,
                apellido VARCHAR(50) NOT NULL,
                fecha_nacimiento DATE NOT NULL,
                edad INTEGER NOT NULL,
                id_categoria INTEGER NOT NULL,
                telefono VARCHAR(20),
                direccion VARCHAR(255),
                id_condicion INTEGER NOT NULL,
                fecha_ingreso DATE NOT NULL,
                FOREIGN KEY (id_categoria) REFERENCES categorias(id) ON DELETE CASCADE,
                FOREIGN KEY (id_condicion) REFERENCES condiciones(id) ON DELETE CASCADE
            );

            -- Tabla para manejar las asistencias de los miembros a las actividades
            CREATE TABLE IF NOT EXISTS asistencias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                id_miembro INTEGER NOT NULL,
                id_actividad INTEGER NOT NULL,
                hora TIME NOT NULL,
                asistio BOOLEAN NOT NULL,
                FOREIGN KEY (id_miembro) REFERENCES miembros(id) ON DELETE CASCADE,
                FOREIGN KEY (id_actividad) REFERENCES actividades(id) ON DELETE CASCADE
            );

            -- Insertar datos iniciales para poder registrar miembros
            INSERT OR IGNORE INTO categorias (id, nombre, descripcion) VALUES 
            (null, 'Niños', '0-12 años'), 
            (null, 'Adolescentes', '13-17 años'), 
            (null, 'Jóvenes', '18-35 años'), 
            (null, 'Adultos', '36+ años');

            INSERT OR IGNORE INTO condiciones (id, nombre, descripcion) VALUES 
            (null, 'Activo', 'Miembro Fiel'), 
            (null, 'Pasivo', 'Asistencia Regular'), 
            (null, 'Crítico', 'Peligro de Inactividad');
        `);
        console.log('Base de datos iniciada correctamente.');

    } catch (error) {
        console.error('Error al iniciar la base de datos: ', error);
        
    }
}

export default db;