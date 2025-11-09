import { pool } from '../config/database'
import { Order, OrderRequest } from '../types'

export async function createOrder(orderRequest: OrderRequest, orderId: string): Promise<Order> {
  const query = `
    INSERT INTO orders (id, user_id, token_in, token_out, amount_in, order_type, status, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
    RETURNING *
  `
  const values = [
    orderId,
    orderRequest.userId,
    orderRequest.tokenIn,
    orderRequest.tokenOut,
    orderRequest.amountIn,
    'market',
    'pending',
  ]
  const result = await pool.query(query, values)
  return mapRowToOrder(result.rows[0])
}

export async function updateOrderStatus(orderId: string, status: string, data?: any): Promise<Order> {
  const updates: string[] = ['status = $2', 'updated_at = NOW()']
  const values: any[] = [orderId, status]
  let paramIndex = 3

  if (data?.dexUsed) {
    updates.push(`dex_used = $${paramIndex}`)
    values.push(data.dexUsed)
    paramIndex++
  }
  if (data?.executedPrice !== undefined) {
    updates.push(`executed_price = $${paramIndex}`)
    values.push(data.executedPrice)
    paramIndex++
  }
  if (data?.txHash) {
    updates.push(`tx_hash = $${paramIndex}`)
    values.push(data.txHash)
    paramIndex++
  }
  if (data?.error) {
    updates.push(`error = $${paramIndex}`)
    values.push(data.error)
    paramIndex++
  }

  const query = `UPDATE orders SET ${updates.join(', ')} WHERE id = $1 RETURNING *`
  const result = await pool.query(query, values)
  return mapRowToOrder(result.rows[0])
}

export async function getOrder(orderId: string): Promise<Order | null> {
  const query = 'SELECT * FROM orders WHERE id = $1'
  const result = await pool.query(query, [orderId])
  if (result.rows.length === 0) return null
  return mapRowToOrder(result.rows[0])
}

function mapRowToOrder(row: any): Order {
  return {
    id: row.id,
    userId: row.user_id,
    tokenIn: row.token_in,
    tokenOut: row.token_out,
    amountIn: parseFloat(row.amount_in),
    orderType: row.order_type,
    status: row.status,
    dexUsed: row.dex_used || undefined,
    executedPrice: row.executed_price ? parseFloat(row.executed_price) : undefined,
    txHash: row.tx_hash || undefined,
    error: row.error || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

