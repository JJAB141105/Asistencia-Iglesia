import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('iglesia.db');

export const initDatabase = async () => {
    try {
        await db.execAsync(`
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL,
                apellido VARCHAR(50) NOT NULL,
                email VARCHAR(100) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL
            );
            CREATE TABLE IF NOT EXISTS categorias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL UNIQUE,
                descripcion TEXT
            );
            CREATE TABLE IF NOT EXISTS condiciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre VARCHAR(50) NOT NULL UNIQUE,
                descripcion TEXT
            );
            CREATE TABLE IF NOT EXISTS actividades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                id_categoria INTEGER NOT NULL,
                fecha DATE NOT NULL,
                hora TIME NOT NULL,
                descripcion TEXT,
                FOREIGN KEY (id_categoria) REFERENCES categorias(id) ON DELETE CASCADE
            );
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
            CREATE TABLE IF NOT EXISTS asistencias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                id_miembro INTEGER NOT NULL,
                id_actividad INTEGER NOT NULL,
                hora TIME NOT NULL,
                asistio BOOLEAN NOT NULL,
                FOREIGN KEY (id_miembro) REFERENCES miembros(id) ON DELETE CASCADE,
                FOREIGN KEY (id_actividad) REFERENCES actividades(id) ON DELETE CASCADE
            );
        `);
        console.log('Base de datos iniciada correctamente.');

    } catch (error) {
        console.error('Error al iniciar la base de datos: ', error);
        
    }
}

export default db;