# Order Execution Engine

A production-ready order execution engine with DEX routing, real-time WebSocket status updates, and queue-based processing architecture.

## Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Order Execution Workflow                     │
└─────────────────────────────────────────────────────────────────┘

1. CLIENT REQUEST
   │
   ├─ POST /api/orders/execute
   │  └─ { userId, tokenIn, tokenOut, amountIn }
   │
   └─► Order Created (status: pending)
       │
       ├─ Saved to PostgreSQL
       ├─ Cached in Redis (TTL: 1 hour)
       └─ Added to BullMQ Queue
       │
       └─► Returns orderId to client

2. QUEUE PROCESSING
   │
   ├─ Worker picks up order (10 concurrent workers)
   │
   └─► Status: routing
       │
       ├─ Query Raydium DEX (200ms delay)
       │  └─ Price: 100, Fee: 0.003
       │
       ├─ Query Meteora DEX (200ms delay)
       │  └─ Price: 98, Fee: 0.002
       │
       └─► Select Best DEX (Meteora - better after fees)

3. TRANSACTION BUILDING
   │
   └─► Status: building
       │
       └─ Simulate transaction construction (500ms)

4. SUBMISSION
   │
   └─► Status: submitted
       │
       └─ Simulate execution (2000ms)

5. CONFIRMATION
   │
   └─► Status: confirmed
       │
       ├─ Generate transaction hash
       ├─ Record executed price
       └─ Remove from Redis cache

6. WEBSOCKET UPDATES
   │
   └─ Real-time status streaming
       │
       ├─ pending → routing → building → submitted → confirmed
       └─ Each status change emits WebSocket message
```

## Overview

The Order Execution Engine is a microservice designed to process market orders through decentralized exchange (DEX) routing. It implements a queue-based architecture with real-time status updates via WebSocket connections, ensuring reliable order processing and transparent status tracking.

### Key Features

- **DEX Routing**: Automatically routes orders to the best available DEX (Raydium or Meteora) based on price and fees
- **Real-time Updates**: WebSocket streaming for live order status updates
- **Queue Management**: BullMQ-based job queue with configurable concurrency and rate limiting
- **Persistence**: PostgreSQL for order history, Redis for active order caching
- **Error Handling**: Exponential backoff retry mechanism (3 attempts)
- **Scalability**: Supports 10 concurrent orders, 100 orders per minute

## Architecture

### System Components

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Client    │────▶│  Fastify API │────▶│   BullMQ    │
│  (Postman)  │     │   Server     │     │    Queue    │
└─────────────┘     └──────────────┘     └─────────────┘
                            │                    │
                            │                    ▼
                    ┌───────┴───────┐     ┌─────────────┐
                    │               │     │   Worker    │
                    ▼               ▼     │  (10x)      │
              ┌──────────┐    ┌─────────┐ └─────────────┘
              │PostgreSQL│    │  Redis  │        │
              │  Orders  │    │  Cache  │        ▼
              └──────────┘    └─────────┘ ┌─────────────┐
                                          │DEX Router   │
                                          │Processor    │
                                          └─────────────┘
```

### Technology Stack

- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Fastify with WebSocket support
- **Queue**: BullMQ with Redis backend
- **Database**: PostgreSQL 15
- **Cache**: Redis 7
- **Logging**: Pino with pretty printing

## Setup

### Prerequisites

- Node.js 18 or higher
- Docker and Docker Compose
- npm or yarn package manager

### Installation

1. **Start Infrastructure Services**

   ```bash
   docker compose up -d
   ```

   This starts PostgreSQL and Redis containers with health checks enabled.

2. **Install Dependencies**

   ```bash
   npm install
   ```

3. **Initialize Database**

   ```bash
   npm run migrate
   ```

   Creates the `orders` table and required indexes.

4. **Start Development Server**

   ```bash
   npm run dev
   ```

   Server starts on `http://localhost:3000` with hot reload enabled.

### Production Build

```bash
npm run build
npm start
```

## API Documentation

### Health Check

**Endpoint**: `GET /health`

**Response**:
```json
{
  "status": "ok",
  "service": "order-execution-engine",
  "timestamp": 1234567890
}
```

### Execute Order

**Endpoint**: `POST /api/orders/execute`

**Request Body**:
```json
{
  "userId": "user123",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 10
}
```

**Response**:
```json
{
  "orderId": "uuid-here",
  "message": "order queued, connect to ws://host/api/orders/{orderId}/stream for updates"
}
```

**Validation**:
- All fields are required
- `amountIn` must be a positive number

### WebSocket Status Stream

**Endpoint**: `ws://localhost:3000/api/orders/:orderId/stream`

**Connection**: Connect after executing an order using the returned `orderId`

**Message Format**:
```json
{
  "orderId": "uuid-here",
  "status": "routing|building|submitted|confirmed|failed",
  "data": {
    "dexUsed": "meteora",
    "txHash": "mock-tx-uuid",
    "executedPrice": 98
  },
  "timestamp": 1234567890
}
```

**Status Flow**:
1. `pending` - Order created and queued
2. `routing` - Querying DEXes for best price
3. `building` - Constructing transaction
4. `submitted` - Transaction submitted for execution
5. `confirmed` - Order completed with transaction hash
6. `failed` - Order failed (includes error message)

## Order Processing

### DEX Routing Logic

The system queries both Raydium and Meteora DEXes simultaneously:

- **Raydium**: Fixed price 100, fee 0.003
- **Meteora**: Fixed price 98, fee 0.002

Selection is based on estimated output after fees:
```
estimatedOutput = amountIn × price × (1 - fee)
```

Meteora is typically selected due to lower total cost.

### Processing Timeline

- **Initial Delay**: 10 seconds (allows WebSocket connection)
- **Routing**: ~200ms (parallel DEX queries)
- **Building**: 500ms (transaction construction)
- **Execution**: 2000ms (simulated execution)
- **Total**: ~13 seconds

### Queue Configuration

- **Concurrency**: 10 simultaneous orders
- **Rate Limit**: 100 orders per 60 seconds
- **Retry Policy**: 3 attempts with exponential backoff (1s, 2s, 4s)
- **Job Cleanup**: Completed jobs removed, failed jobs retained

## Database Schema

### Orders Table

```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  token_in VARCHAR(50) NOT NULL,
  token_out VARCHAR(50) NOT NULL,
  amount_in DECIMAL(20,8) NOT NULL,
  order_type VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  dex_used VARCHAR(50),
  executed_price DECIMAL(20,8),
  tx_hash VARCHAR(255),
  error TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
```

## Testing

### Running Tests

```bash
npm test
```

### Test Coverage

- DEX router functionality (quote retrieval, best selection)
- Order queue management (job processing, retries, concurrency)
- WebSocket manager (connection handling, message emission)
- Order processor (complete status flow, error handling)
- API endpoints (validation, order creation)

## Deployment

### Environment Variables

```env
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/orderengine
REDIS_URL=redis://localhost:6379
NODE_ENV=production
```

### Deployment Platforms

The application is compatible with:
- Render
- Railway
- Fly.io
- Any platform supporting Node.js, PostgreSQL, and Redis

### Deployment Checklist

1. Provision PostgreSQL database
2. Provision Redis instance
3. Set environment variables
4. Run database migrations: `npm run migrate`
5. Start application: `npm start`

## Project Structure

```
src/
├── config/          # Database and Redis configuration
│   ├── database.ts
│   └── redis.ts
├── services/        # Business logic
│   ├── dex-router.ts       # DEX quote retrieval
│   ├── order-processor.ts  # Order processing flow
│   └── websocket-manager.ts # WebSocket connection management
├── queue/           # BullMQ queue setup
│   └── order-queue.ts
├── models/          # Database models
│   └── order.ts
├── routes/           # API routes
│   └── orders.ts
├── types/            # TypeScript type definitions
│   └── index.ts
├── scripts/          # Utility scripts
│   └── migrate.ts
└── server.ts         # Application entry point

tests/                # Test files
docker-compose.yml    # Local infrastructure
```

## Design Decisions

### Market Order Implementation

Market orders were selected as the initial order type for their simplicity and immediate execution requirements. They execute at current market price without additional monitoring or trigger conditions, allowing the system to focus on core functionality: DEX routing, queue management, and real-time status updates.

### Extension Points

**Limit Orders**: Add a price monitoring service that polls target price every 5 seconds, triggering execution when the target is met through the existing order processor.

**Sniper Orders**: Implement a token launch listener that monitors new token launches and executes immediately on detection using the existing order execution flow.
