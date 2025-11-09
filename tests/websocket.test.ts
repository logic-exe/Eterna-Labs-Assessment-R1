import { registerConnection, emitStatusUpdate, removeConnection } from '../src/services/websocket-manager'
import { WebSocket } from 'ws'

describe('websocket-manager', () => {
  let mockWs: any

  beforeEach(() => {
    mockWs = {
      readyState: WebSocket.OPEN,
      send: jest.fn(),
      on: jest.fn(),
    }
  })

  test('emits status updates', () => {
    registerConnection('test-order-id', mockWs as any)
    emitStatusUpdate('test-order-id', 'routing')

    expect(mockWs.send).toHaveBeenCalled()
    const callArg = mockWs.send.mock.calls[0][0]
    const message = JSON.parse(callArg)
    expect(message.orderId).toBe('test-order-id')
    expect(message.status).toBe('routing')
    expect(message.timestamp).toBeDefined()
  })

  test('handles disconnect', () => {
    registerConnection('test-order-id-2', mockWs as any)
    expect(mockWs.on).toHaveBeenCalledWith('close', expect.any(Function))

    const closeHandler = mockWs.on.mock.calls.find((call: any[]) => call[0] === 'close')[1]
    closeHandler()
    emitStatusUpdate('test-order-id-2', 'routing')
    expect(mockWs.send).not.toHaveBeenCalled()
  })

  test('does not emit to closed connection', () => {
    mockWs.readyState = WebSocket.CLOSED
    registerConnection('test-order-id-3', mockWs as any)
    emitStatusUpdate('test-order-id-3', 'routing')
    expect(mockWs.send).not.toHaveBeenCalled()
  })

  test('removes connection', () => {
    registerConnection('test-order-id-4', mockWs as any)
    removeConnection('test-order-id-4')
    emitStatusUpdate('test-order-id-4', 'routing')
    expect(mockWs.send).not.toHaveBeenCalled()
  })
})

