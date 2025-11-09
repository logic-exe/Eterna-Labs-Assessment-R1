import Redis from 'ioredis'

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379'

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
})

export async function initRedis() {
  try {
    await redis.ping()
  } catch (error) {
    throw new Error(`redis connection failed: ${error}`)
  }
}

export async function closeRedis() {
  await redis.quit()
}

