# Real-Time SSE Notification Service

A robust real-time notification backend service built with Node.js, Express, and Server-Sent Events (SSE). It manages persistent client connections, persists events in PostgreSQL for reliability, and supports event replay for seamless reconnections.

## Features
- **Server-Sent Events (SSE)**: Unidirectional real-time data streaming over HTTP.
- **Event Replay**: Clients can request missed messages by passing the `Last-Event-ID` header.
- **Channel Publish/Subscribe**: Users can subscribe to specific channels (e.g., `news`, `alerts`).
- **Connection Management**: In-memory connection tracking with graceful cleanup and disconnect handling.
- **Heartbeat Mechanism**: Periodic keep-alive comments sent every 15s to keep idle connections open through proxies.
- **Database Persistence**: Stores all events and user subscriptions using PostgreSQL for reliability and history access.

## Architecture
- **Web Framework**: Express.js
- **Database**: PostgreSQL 13 (via `pg` client)
- **Containerization**: Docker & Docker Compose

## Prerequisites
- Docker 
- Docker Compose

## Setup Instructions

1. **Clone the repository.**
2. **Start the services footprint**:
   ```bash
   docker-compose up -d --build
   ```
   This will spin up both the `app` container (on port 8080) and the `db` PostgreSQL instance (on port 5432). The database is automatically initialized and seeded via the script in the `seeds/` directory.

3. Verify the service is running:
   ```bash
   curl http://localhost:8080/api/events/status
   ```

## API Testing Guide

The system exposes several API endpoints for managing channels, subscriptions, and events.

### 1. Subscribe to a stream
Open a terminal and connect via `curl`. We will act as `user1`. Since `user1` is pre-seeded with subscriptions to `news` and `alerts`, you will immediately receive the connection stream:
```bash
curl --no-buffer "http://localhost:8080/api/events/stream?userId=user1"
```

### 2. Publish an event
Open a *second* terminal to trigger an event notification:
```bash
curl -X POST http://localhost:8080/api/events/publish \
  -H "Content-Type: application/json" \
  -d '{"channel": "news", "event_type": "alert", "payload": {"msg": "Live update received!"}}'
```
You should see the message arrive instantly in your first terminal.

### 3. Reconnection & Event Replay
1. Cancel the stream in your first terminal (`Ctrl+C`).
2. Publish another event in the second terminal:
   ```bash
   curl -X POST http://localhost:8080/api/events/publish \
     -H "Content-Type: application/json" \
     -d '{"channel": "news", "event_type": "alert", "payload": {"msg": "Missed message!"}}'
   ```
3. Reconnect your first terminal, passing the ID of the last event you received (e.g., if the last event had `id: 5`, pass `5` as the `Last-Event-ID`):
   ```bash
   curl --no-buffer -H "Last-Event-ID: 5" "http://localhost:8080/api/events/stream?userId=user1"
   ```
4. Upon connection, the server queries the database and immediately replays the missed messages for `user1`'s subscribed channels!

## Endpoints Summary

- **`GET /api/events/stream?userId=...`**: Connects to the SSE stream. Requires `userId`. Honors `Last-Event-ID` header.
- **`POST /api/events/publish`**: Broadcast event to channel. Body: `{ channel, event_type, payload }`
- **`POST /api/events/channels/subscribe`**: Register user. Body: `{ userId, channel }`
- **`POST /api/events/channels/unsubscribe`**: Unregister user. Body: `{ userId, channel }`
- **`GET /api/events/history?channel=...`**: Fetch historic notifications for a given channel.
- **`GET /api/events/status`**: Server health and connection counts.


## Development Notes

