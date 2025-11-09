import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import { ordersRoutes } from '../src/routes/orders'
import { createOrder } from '../src/models/order'
import { addOrderToQueue } from '../src/queue/order-queue'
import { redis } from '../src/config/redis'

jest.mock('../src/models/order')
jest.mock('../src/queue/order-queue')
jest.mock('../src/config/redis')

describe('api', () => {
  let app: any

  beforeEach(async () => {
    app = Fastify()
    await app.register(websocket)
    await app.register(ordersRoutes)
    jest.clearAllMocks()
  })

  afterEach(async () => {
    await app.close()
  })

  test('validates input correctly', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        userId: 'user1',
        tokenIn: 'SOL',
      },
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.error).toContain('all fields required')
  })

  test('validates amountIn is positive', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: -10,
      },
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.error).toContain('positive number')
  })

  test('returns orderId on submission', async () => {
    const mockOrder = {
      id: 'test-order-id',
      userId: 'user1',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 10,
      orderType: 'market',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    ;(createOrder as jest.Mock).mockResolvedValue(mockOrder)
    ;(redis.setex as jest.Mock).mockResolvedValue('OK')
    ;(addOrderToQueue as jest.Mock).mockResolvedValue(undefined)

    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 10,
      },
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body)
    expect(body.orderId).toBe('test-order-id')
    expect(body.message).toContain('order queued')
    expect(createOrder).toHaveBeenCalled()
    expect(redis.setex).toHaveBeenCalled()
    expect(addOrderToQueue).toHaveBeenCalled()
  })
})

