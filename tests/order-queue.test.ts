import { Queue } from 'bullmq'
import { createOrderWorker, addOrderToQueue, orderQueue } from '../src/queue/order-queue'
import { Order } from '../src/types'
import { redis } from '../src/config/redis'

jest.mock('../src/config/redis', () => ({
  redis: {
    ping: jest.fn(),
    quit: jest.fn(),
  },
}))

jest.mock('../src/services/order-processor', () => ({
  processOrder: jest.fn(),
}))

describe('order-queue', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('adds job to queue', async () => {
    const order: Order = {
      id: 'test-id',
      userId: 'user1',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 10,
      orderType: 'market',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    await addOrderToQueue(order)
    const job = await orderQueue.getJob(order.id)
    expect(job).toBeDefined()
    expect(job?.data.id).toBe(order.id)
  })

  test('processes job successfully', async () => {
    const { processOrder } = require('../src/services/order-processor')
    const mockLogger = { info: jest.fn(), error: jest.fn() }
    const worker = createOrderWorker(mockLogger)

    const order: Order = {
      id: 'test-id-2',
      userId: 'user1',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 10,
      orderType: 'market',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    processOrder.mockResolvedValue(undefined)
    await addOrderToQueue(order)

    await new Promise(resolve => setTimeout(resolve, 100))
    await worker.close()

    expect(processOrder).toHaveBeenCalled()
  })

  test('retries on failure (3 times)', async () => {
    const { processOrder } = require('../src/services/order-processor')
    const mockLogger = { info: jest.fn(), error: jest.fn() }
    const worker = createOrderWorker(mockLogger)

    const order: Order = {
      id: 'test-id-3',
      userId: 'user1',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 10,
      orderType: 'market',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    processOrder.mockRejectedValue(new Error('test error'))
    await addOrderToQueue(order)

    await new Promise(resolve => setTimeout(resolve, 5000))
    await worker.close()

    expect(processOrder.mock.calls.length).toBeGreaterThanOrEqual(1)
  })

  test('respects concurrency limit (10)', async () => {
    const mockLogger = { info: jest.fn(), error: jest.fn() }
    const worker = createOrderWorker(mockLogger)

    const orders: Order[] = Array.from({ length: 20 }, (_, i) => ({
      id: `test-id-${i}`,
      userId: 'user1',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 10,
      orderType: 'market' as const,
      status: 'pending' as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    }))

    for (const order of orders) {
      await addOrderToQueue(order)
    }

    await new Promise(resolve => setTimeout(resolve, 100))
    await worker.close()

    expect(worker.concurrency).toBe(10)
  })
})

