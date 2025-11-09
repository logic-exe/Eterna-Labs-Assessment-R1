#!/bin/bash

echo "Setting up Order Execution Engine..."
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "Docker is not running. Please start Docker Desktop first."
    exit 1
fi

echo "Docker is running"
echo ""

# Start Docker services
echo "Starting PostgreSQL and Redis..."
docker compose up -d

# Wait for services to be ready
echo "Waiting for services to be ready..."
sleep 5

# Check if services are healthy
if ! docker compose ps | grep -q "healthy"; then
    echo "Services are starting, waiting a bit more..."
    sleep 10
fi

echo "Services are running"
echo ""

# Install dependencies
echo "Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "Failed to install dependencies"
    exit 1
fi

echo "Dependencies installed"
echo ""

# Run migrations
echo "Running database migrations..."
npm run migrate

if [ $? -ne 0 ]; then
    echo "Migration failed. Make sure PostgreSQL is running."
    exit 1
fi

echo "Database migrated"
echo ""
echo "Setup complete!"
echo ""

