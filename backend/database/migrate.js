import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.join(__dirname, 'migrations');

// Same strategy as src/config/db.js: DATABASE_URL (SSL) or DB_* (SSL only if DB_SSL === "true")
const pool = new Pool({
  ...(process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 5432,
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      }),
  max: 10,
  idleTimeoutMillis: 30000,
});

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function getAppliedMigrations(client) {
  const { rows } = await client.query('SELECT filename FROM schema_migrations');
  return new Set(rows.map((row) => row.filename));
}

async function runMigrationFile(client, filename) {
  const filePath = path.join(migrationsDir, filename);
  const ext = path.extname(filename).toLowerCase();

  if (ext === '.sql') {
    const sql = await fs.readFile(filePath, 'utf8');
    await client.query(sql);
    return;
  }

  if (ext === '.js') {
    const moduleUrl = pathToFileURL(filePath).href;
    const mod = await import(moduleUrl);
    if (typeof mod.up === 'function') {
      await mod.up(client);
    } else if (typeof mod.default === 'function') {
      await mod.default(client);
    } else {
      throw new Error(`El archivo ${filename} debe exportar una función "up(client)" o "default(client)".`);
    }
  }
}

async function runMigrations() {
  const client = await pool.connect();

  try {
    await fs.mkdir(migrationsDir, { recursive: true });
    await ensureMigrationsTable(client);

    const entries = await fs.readdir(migrationsDir, { withFileTypes: true });
    const migrationFiles = entries
      .filter((entry) => entry.isFile() && ['.sql', '.js'].includes(path.extname(entry.name).toLowerCase()))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const applied = await getAppliedMigrations(client);
    const pending = migrationFiles.filter((file) => !applied.has(file));

    if (pending.length === 0) {
      console.log('No hay migraciones pendientes por ejecutar.');
      return;
    }

    for (const file of pending) {
      console.log(`Ejecutando migración: ${file}...`);
      await client.query('BEGIN');
      try {
        await runMigrationFile(client, file);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file]
        );
        await client.query('COMMIT');
        console.log(`Completada: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`Error en migración ${file}:`, err.message);
        throw err;
      }
    }

    console.log('Todas las migraciones pendientes se aplicaron correctamente.');
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch(() => {
  process.exit(1);
});