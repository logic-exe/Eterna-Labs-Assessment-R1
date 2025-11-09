import { processOrder } from '../src/services/order-processor'
import { Order } from '../src/types'
import { updateOrderStatus } from '../src/models/order'
import { getBestQuote } from '../src/services/dex-router'
import { emitStatusUpdate } from '../src/services/websocket-manager'

jest.mock('../src/models/order')
jest.mock('../src/services/dex-router')
jest.mock('../src/services/websocket-manager')

describe('order-processor', () => {
  const mockLogger = {
    info: jest.fn(),
    error: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test('complete flow from pending to confirmed', async () => {
    const order: Order = {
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

    const mockQuote = {
      dex: 'meteora',
      price: 98,
      fee: 0.002,
      estimatedOutput: 978.04,
    }

    ;(getBestQuote as jest.Mock).mockResolvedValue(mockQuote)
    ;(updateOrderStatus as jest.Mock).mockResolvedValue(order)

    const processPromise = processOrder(order, mockLogger)

    await jest.advanceTimersByTimeAsync(200)
    await jest.advanceTimersByTimeAsync(500)
    await jest.advanceTimersByTimeAsync(2000)

    await processPromise

    expect(updateOrderStatus).toHaveBeenCalledWith(order.id, 'routing')
    expect(updateOrderStatus).toHaveBeenCalledWith(order.id, 'building', { dexUsed: 'meteora' })
    expect(updateOrderStatus).toHaveBeenCalledWith(order.id, 'submitted', { dexUsed: 'meteora' })
    expect(updateOrderStatus).toHaveBeenCalledWith(
      order.id,
      'confirmed',
      expect.objectContaining({
        dexUsed: 'meteora',
        executedPrice: 98,
        txHash: expect.stringMatching(/^mock-tx-/),
      })
    )

    expect(emitStatusUpdate).toHaveBeenCalledWith(order.id, 'routing')
    expect(emitStatusUpdate).toHaveBeenCalledWith(order.id, 'building', { dexUsed: 'meteora' })
    expect(emitStatusUpdate).toHaveBeenCalledWith(order.id, 'submitted', { dexUsed: 'meteora' })
    expect(emitStatusUpdate).toHaveBeenCalledWith(
      order.id,
      'confirmed',
      expect.objectContaining({
        txHash: expect.stringMatching(/^mock-tx-/),
        executedPrice: 98,
      })
    )
  })

  test('handles errors and updates to failed status', async () => {
    const order: Order = {
      id: 'test-order-id-2',
      userId: 'user1',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 10,
      orderType: 'market',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    const testError = new Error('test error')
    ;(getBestQuote as jest.Mock).mockRejectedValue(testError)
    ;(updateOrderStatus as jest.Mock).mockResolvedValue(order)

    await expect(processOrder(order, mockLogger)).rejects.toThrow('test error')

    expect(updateOrderStatus).toHaveBeenCalledWith(order.id, 'failed', { error: 'test error' })
    expect(emitStatusUpdate).toHaveBeenCalledWith(order.id, 'failed', { error: 'test error' })
  })
})

