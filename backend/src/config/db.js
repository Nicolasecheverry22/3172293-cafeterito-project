// Pool único de PostgreSQL reutilizado en toda la aplicación.
import pkg from "pg";
import dotenv from "dotenv";

const { Pool } = pkg;

// Carga .env antes de leer process.env
dotenv.config();

// Opciones comunes del pool
const poolOptions = {
    // Número máximo de conexiones activas en el pool
    max: 10,
    // Tiempo máximo (ms) que una conexión puede estar inactiva antes de cerrarse
    idleTimeoutMillis: 30000,
};

// Producción (Neon/Render): DATABASE_URL con SSL obligatorio.
// Local: variables DB_* y SSL solo si DB_SSL === "true".
const connectionConfig = process.env.DATABASE_URL
    ? {
          connectionString: process.env.DATABASE_URL,
          ssl: { rejectUnauthorized: false },
      }
    : {
          host: process.env.DB_HOST,
          port: process.env.DB_PORT,
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_NAME,
          ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
      };

export const pool = new Pool({ ...connectionConfig, ...poolOptions });

// Log de cada conexión nueva (útil en desarrollo)
pool.on("connect", () => {
    console.log("Conectado a PostgreSQL");
});

// Errores de clientes inactivos del pool (monitoreo y diagnóstico)
pool.on("error", (err) => {
    console.log("Error en la conexion con PostgresSQL", err);
});
