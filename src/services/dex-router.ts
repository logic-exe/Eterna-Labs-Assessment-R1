import { DexQuote } from '../types'

//mock dex router with fixed prices
const RAYDIUM_PRICE = 100
const RAYDIUM_FEE = 0.003
const METEORA_PRICE = 98
const METEORA_FEE = 0.002

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote> {
  await sleep(200)
  const estimatedOutput = amount * RAYDIUM_PRICE * (1 - RAYDIUM_FEE)
  return {
    dex: 'raydium',
    price: RAYDIUM_PRICE,
    fee: RAYDIUM_FEE,
    estimatedOutput,
  }
}

export async function getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote> {
  await sleep(200)
  const estimatedOutput = amount * METEORA_PRICE * (1 - METEORA_FEE)
  return {
    dex: 'meteora',
    price: METEORA_PRICE,
    fee: METEORA_FEE,
    estimatedOutput,
  }
}

export async function getBestQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote> {
  const [raydiumQuote, meteoraQuote] = await Promise.all([
    getRaydiumQuote(tokenIn, tokenOut, amount),
    getMeteoraQuote(tokenIn, tokenOut, amount),
  ])

  if (meteoraQuote.estimatedOutput > raydiumQuote.estimatedOutput) {
    return meteoraQuote
  }
  return raydiumQuote
}

