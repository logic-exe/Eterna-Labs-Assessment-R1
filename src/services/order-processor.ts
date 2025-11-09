import { Order } from '../types'
import { updateOrderStatus } from '../models/order'
import { emitStatusUpdate } from './websocket-manager'
import { v4 as uuidv4 } from 'uuid'

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function generateMockTxHash(): string {
  return `mock-tx-${uuidv4()}`
}

export async function processOrder(order: Order, logger: any): Promise<void> {
  try {
    //initial delay to allow websocket connection
    await sleep(10000)
    
    //update status to routing
    await updateOrderStatus(order.id, 'routing')
    emitStatusUpdate(order.id, 'routing', {
      message: 'Querying DEXes for best price...',
      dexes: ['Raydium', 'Meteora'],
      criteria: 'Selecting DEX with highest estimated output after fees',
    })
    logger.info({ orderId: order.id }, 'order status: routing')

    //get individual quotes for detailed comparison
    const { getRaydiumQuote, getMeteoraQuote } = await import('./dex-router')
    const [raydiumQuote, meteoraQuote] = await Promise.all([
      getRaydiumQuote(order.tokenIn, order.tokenOut, order.amountIn),
      getMeteoraQuote(order.tokenIn, order.tokenOut, order.amountIn),
    ])
    
    //select best quote
    const quote = meteoraQuote.estimatedOutput > raydiumQuote.estimatedOutput 
      ? meteoraQuote 
      : raydiumQuote
    
    const routingDetails = {
      raydium: {
        price: raydiumQuote.price,
        fee: raydiumQuote.fee,
        estimatedOutput: raydiumQuote.estimatedOutput,
        calculation: `${order.amountIn} × ${raydiumQuote.price} × (1 - ${raydiumQuote.fee}) = ${raydiumQuote.estimatedOutput.toFixed(4)}`,
      },
      meteora: {
        price: meteoraQuote.price,
        fee: meteoraQuote.fee,
        estimatedOutput: meteoraQuote.estimatedOutput,
        calculation: `${order.amountIn} × ${meteoraQuote.price} × (1 - ${meteoraQuote.fee}) = ${meteoraQuote.estimatedOutput.toFixed(4)}`,
      },
      selected: quote.dex,
      reason: quote.dex === 'meteora' 
        ? `Meteora selected: Higher output (${meteoraQuote.estimatedOutput.toFixed(4)} vs ${raydiumQuote.estimatedOutput.toFixed(4)})`
        : `Raydium selected: Higher output (${raydiumQuote.estimatedOutput.toFixed(4)} vs ${meteoraQuote.estimatedOutput.toFixed(4)})`,
    }
    
    logger.info(
      { orderId: order.id, dex: quote.dex, price: quote.price, fee: quote.fee },
      `routing to ${quote.dex} - price: ${quote.price}, fee: ${quote.fee}`
    )

    //update status to building
    await updateOrderStatus(order.id, 'building', { dexUsed: quote.dex })
    emitStatusUpdate(order.id, 'building', {
      dexUsed: quote.dex,
      routingDetails,
      message: `Building transaction for ${quote.dex}...`,
      steps: [
        'Validating token addresses',
        'Calculating slippage tolerance',
        'Constructing swap parameters',
        'Preparing transaction payload',
      ],
    })
    logger.info({ orderId: order.id }, 'order status: building')

    //simulate transaction building
    await sleep(2000)

    //update status to submitted
    await updateOrderStatus(order.id, 'submitted', { dexUsed: quote.dex })
    emitStatusUpdate(order.id, 'submitted', {
      dexUsed: quote.dex,
      message: 'Transaction submitted to blockchain...',
      details: 'Waiting for network confirmation',
    })
    logger.info({ orderId: order.id }, 'order status: submitted')

    //simulate execution
    await sleep(5000)

    //generate mock tx hash
    const txHash = generateMockTxHash()
    const executedPrice = quote.price

    //update status to confirmed
    await updateOrderStatus(order.id, 'confirmed', {
      dexUsed: quote.dex,
      executedPrice,
      txHash,
    })
    emitStatusUpdate(order.id, 'confirmed', { txHash, executedPrice })
    logger.info({ orderId: order.id, txHash }, 'order status: confirmed')
  } catch (error: any) {
    const errorMessage = error?.message || 'unknown error'
    await updateOrderStatus(order.id, 'failed', { error: errorMessage })
    emitStatusUpdate(order.id, 'failed', { error: errorMessage })
    logger.error({ orderId: order.id, error: errorMessage }, 'order processing failed')
    throw error
  }
}

