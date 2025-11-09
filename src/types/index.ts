export type OrderStatus = 'pending' | 'routing' | 'building' | 'submitted' | 'confirmed' | 'failed'
export type OrderType = 'market'

export interface Order {
  id: string
  userId: string
  tokenIn: string
  tokenOut: string
  amountIn: number
  orderType: OrderType
  status: OrderStatus
  dexUsed?: string
  executedPrice?: number
  txHash?: string
  error?: string
  createdAt: Date
  updatedAt: Date
}

export interface OrderRequest {
  userId: string
  tokenIn: string
  tokenOut: string
  amountIn: number
}

export interface DexQuote {
  dex: string
  price: number
  fee: number
  estimatedOutput: number
}

export interface SwapResult {
  txHash: string
  executedPrice: number
}

export interface WebSocketMessage {
  orderId: string
  status: OrderStatus
  data?: any
  timestamp: number
}

