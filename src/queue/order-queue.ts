import { Queue, Worker, Job } from 'bullmq'
import { redis } from '../config/redis'
import { Order } from '../types'
import { processOrder } from '../services/order-processor'
import { emitStatusUpdate } from '../services/websocket-manager'
import { getOrder } from '../models/order'

const queueName = 'order-execution'

export const orderQueue = new Queue(queueName, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
})

export function createOrderWorker(logger: any) {
  const worker = new Worker(
    queueName,
    async (job: Job<Order>) => {
      const order = job.data
      await processOrder(order, logger)
    },
    {
      connection: redis,
      concurrency: 10,
      limiter: {
        max: 100,
        duration: 60000,
      },
    }
  )

  worker.on('completed', async (job: Job) => {
    const order = job.data as Order
    await redis.del(`order:${order.id}`)
  })

  worker.on('failed', async (job: Job | undefined, error: Error) => {
    if (job) {
      const order = job.data as Order
      const updatedOrder = await getOrder(order.id)
      if (updatedOrder) {
        emitStatusUpdate(updatedOrder.id, 'failed', { error: error.message })
        await redis.del(`order:${order.id}`)
      }
    }
  })

  return worker
}

export async function addOrderToQueue(order: Order) {
  await orderQueue.add('process-order', order, {
    jobId: order.id,
  })
}

export async function closeQueue() {
  await orderQueue.close()
}

