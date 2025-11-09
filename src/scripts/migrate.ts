import { pool } from '../config/database'

async function migrate() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id UUID PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        token_in VARCHAR(50) NOT NULL,
        token_out VARCHAR(50) NOT NULL,
        amount_in DECIMAL(20,8) NOT NULL,
        order_type VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL,
        dex_used VARCHAR(50),
        executed_price DECIMAL(20,8),
        tx_hash VARCHAR(255),
        error TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)
    `)

    console.log('migration completed successfully')
    process.exit(0)
  } catch (error) {
    console.error('migration failed:', error)
    process.exit(1)
  }
}

migrate()

