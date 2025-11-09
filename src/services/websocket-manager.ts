import { WebSocketMessage, OrderStatus } from '../types'

const connections = new Map<string, any>()

export function registerConnection(orderId: string, ws: any) {
  connections.set(orderId, ws)
  console.log(`[WebSocket] Connection registered for orderId: ${orderId}`)
  console.log(`[WebSocket] Connection object keys:`, Object.keys(ws))
  console.log(`[WebSocket] Has socket:`, !!ws.socket)
  
  //handle close event
  const socket = ws.socket || ws
  if (socket && socket.on) {
    socket.on('close', () => {
      console.log(`[WebSocket] Connection closed for orderId: ${orderId}`)
      connections.delete(orderId)
    })
  } else if (ws.on) {
    ws.on('close', () => {
      console.log(`[WebSocket] Connection closed for orderId: ${orderId}`)
      connections.delete(orderId)
    })
  }
}

export function emitStatusUpdate(orderId: string, status: OrderStatus, data?: any) {
  const ws = connections.get(orderId)
  if (!ws) {
    console.log(`[WebSocket] No connection found for orderId: ${orderId} - status: ${status}`)
    return
  }

  //get the actual socket (Fastify wraps it in connection.socket)
  const socket = ws.socket || ws
  
  //check if connection is open (WebSocket.OPEN = 1)
  //if readyState is undefined, assume it's open (for Fastify compatibility)
  const readyState = socket.readyState !== undefined ? socket.readyState : (ws.readyState !== undefined ? ws.readyState : undefined)
  if (readyState !== undefined && readyState !== 1) {
    console.log(`[WebSocket] Connection not open for orderId: ${orderId}, readyState: ${readyState}`)
    return
  }

  const message: WebSocketMessage = {
    orderId,
    status,
    data,
    timestamp: Date.now(),
  }

  try {
    const messageStr = JSON.stringify(message)
    console.log(`[WebSocket] Sending message to orderId ${orderId}, status: ${status}`)
    
    //try different ways to send based on Fastify WebSocket structure
    //Fastify WebSocket: connection.socket is the actual WebSocket
    if (socket && typeof socket.send === 'function') {
      socket.send(messageStr)
      console.log(`[WebSocket] ✓ Message sent via socket.send`)
    } else if (ws && typeof ws.send === 'function') {
      ws.send(messageStr)
      console.log(`[WebSocket] ✓ Message sent via ws.send`)
    } else {
      console.error(`[WebSocket] ✗ No send method found. socket:`, !!socket, 'ws:', !!ws)
      console.error(`[WebSocket] socket.send:`, typeof socket?.send, 'ws.send:', typeof ws?.send)
    }
  } catch (error) {
    console.error(`[WebSocket] Error sending message to orderId ${orderId}:`, error)
    //connection closed, remove from map
    connections.delete(orderId)
  }
}

export function removeConnection(orderId: string) {
  connections.delete(orderId)
}

