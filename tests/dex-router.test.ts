import { getRaydiumQuote, getMeteoraQuote, getBestQuote } from '../src/services/dex-router'

describe('dex-router', () => {
  test('returns raydium quote correctly', async () => {
    const quote = await getRaydiumQuote('SOL', 'USDC', 10)
    expect(quote.dex).toBe('raydium')
    expect(quote.price).toBe(100)
    expect(quote.fee).toBe(0.003)
    expect(quote.estimatedOutput).toBe(10 * 100 * (1 - 0.003))
  })

  test('returns meteora quote correctly', async () => {
    const quote = await getMeteoraQuote('SOL', 'USDC', 10)
    expect(quote.dex).toBe('meteora')
    expect(quote.price).toBe(98)
    expect(quote.fee).toBe(0.002)
    expect(quote.estimatedOutput).toBe(10 * 98 * (1 - 0.002))
  })

  test('selects best dex (meteora in our fixed case)', async () => {
    const quote = await getBestQuote('SOL', 'USDC', 10)
    expect(quote.dex).toBe('meteora')
    expect(quote.price).toBe(98)
    expect(quote.fee).toBe(0.002)
  })

  test('simulates network delay', async () => {
    const start = Date.now()
    await getRaydiumQuote('SOL', 'USDC', 10)
    const duration = Date.now() - start
    expect(duration).toBeGreaterThanOrEqual(180)
    expect(duration).toBeLessThan(300)
  })
})

