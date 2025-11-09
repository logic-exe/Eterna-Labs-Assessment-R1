import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import { initDatabase, closeDatabase } from './config/database'
import { initRedis, closeRedis } from './config/redis'
import { ordersRoutes } from './routes/orders'
import { createOrderWorker, closeQueue } from './queue/order-queue'

const port = parseInt(process.env.PORT || '3000', 10)

async function start() {
  const fastify = Fastify({
    logger: {
      transport: process.env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
    },
  })

  //register websocket plugin
  await fastify.register(websocket)

  //initialize database
  await initDatabase()
  fastify.log.info('database connected')

  //initialize redis
  await initRedis()
  fastify.log.info('redis connected')

  //create order worker
  const worker = createOrderWorker(fastify.log)
  fastify.log.info('order worker started')

  //register routes
  await fastify.register(ordersRoutes)

  //graceful shutdown
  const shutdown = async () => {
    fastify.log.info('shutting down...')
    await closeQueue()
    await worker.close()
    await closeDatabase()
    await closeRedis()
    await fastify.close()
    process.exit(0)
  }

  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)

  //start server
  try {
    await fastify.listen({ port, host: '0.0.0.0' })
    fastify.log.info(`server listening on port ${port}`)
  } catch (err) {
    fastify.log.error(err)
    process.exit(1)
  }
}

start()

