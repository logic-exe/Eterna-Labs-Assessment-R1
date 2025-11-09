import { Pool } from 'pg'

const databaseUrl = process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/orderengine'

export const pool = new Pool({
  connectionString: databaseUrl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
})

export async function initDatabase() {
  try {
    await pool.query('SELECT NOW()')
  } catch (error) {
    throw new Error(`database connection failed: ${error}`)
  }
}

export async function closeDatabase() {
  await pool.end()
}

