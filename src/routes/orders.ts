import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { OrderRequest } from '../types'
import { createOrder, getOrder } from '../models/order'
import { addOrderToQueue } from '../queue/order-queue'
import { registerConnection, emitStatusUpdate } from '../services/websocket-manager'
import { redis } from '../config/redis'
import { v4 as uuidv4 } from 'uuid'

interface ExecuteOrderBody {
  userId: string
  tokenIn: string
  tokenOut: string
  amountIn: number
}

export async function ordersRoutes(fastify: FastifyInstance) {
  //health check endpoint
  fastify.get('/health', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({ status: 'ok', service: 'order-execution-engine', timestamp: Date.now() })
  })

  //websocket route for order status updates
  fastify.get('/api/orders/:orderId/stream', { websocket: true }, async (connection: any, req: any) => {
    const orderId = req.params.orderId
    
    //register the connection - Fastify provides connection.socket as the actual WebSocket
    registerConnection(orderId, connection)
    
    //fetch current order status and send it
    try {
      const order = await getOrder(orderId)
      if (order) {
        const data: any = {}
        if (order.dexUsed) data.dexUsed = order.dexUsed
        if (order.txHash) data.txHash = order.txHash
        if (order.executedPrice) data.executedPrice = order.executedPrice
        if (order.error) data.error = order.error
        
        emitStatusUpdate(orderId, order.status as any, Object.keys(data).length > 0 ? data : undefined)
      } else {
        emitStatusUpdate(orderId, 'pending', { orderId })
      }
    } catch (error) {
      emitStatusUpdate(orderId, 'pending', { orderId })
    }
  })

  //post endpoint for order execution
  fastify.post('/api/orders/execute', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as ExecuteOrderBody

    //validate input
    if (!body.userId || !body.tokenIn || !body.tokenOut || !body.amountIn) {
      return reply.code(400).send({ error: 'all fields required: userId, tokenIn, tokenOut, amountIn' })
    }

    if (typeof body.amountIn !== 'number' || body.amountIn <= 0) {
      return reply.code(400).send({ error: 'amountIn must be a positive number' })
    }

    const orderId = uuidv4()
    const orderRequest: OrderRequest = {
      userId: body.userId,
      tokenIn: body.tokenIn,
      tokenOut: body.tokenOut,
      amountIn: body.amountIn,
    }

    try {
      //create order in postgres
      const order = await createOrder(orderRequest, orderId)

      //save to redis active orders
      await redis.setex(`order:${order.id}`, 3600, JSON.stringify(order))

      //add to queue
      await addOrderToQueue(order)

      return reply.send({
        orderId: order.id,
        message: 'order queued, connect to ws://host/api/orders/' + order.id + '/stream for updates',
      })
    } catch (error: any) {
      request.log.error({ error: error.message }, 'failed to create order')
      return reply.code(500).send({ error: 'failed to create order' })
    }
  })
}

