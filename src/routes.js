const express = require('express');
const router = express.Router();
const db = require('./db');
const sse = require('./sse');

// GET /api/events/stream - main SSE endpoint
router.get('/stream', async (req, res) => {
  const { userId, channels: channelsQuery } = req.query;
  if (!userId) {
    return res.status(400).json({ error: 'userId query parameter is required' });
  }
  if (!channelsQuery) {
    return res.status(400).json({ error: 'channels query parameter is required' });
  }

  console.log(`[SSE] Connection attempt: userId=${userId}, channels=${channelsQuery}`);

  const requestedChannels = channelsQuery.split(',');

  try {
    // Check if the user is subscribed to the requested channels
    const subsResult = await db.query(
      'SELECT channel FROM user_subscriptions WHERE user_id = $1 AND channel = ANY($2)',
      [userId, requestedChannels]
    );
    const validChannels = subsResult.rows.map(r => r.channel);

    if (validChannels.length === 0) {
      console.log(`[SSE] Permission denied: user ${userId} not subscribed to requested channels`);
      return res.status(403).json({ error: 'User is not subscribed to any of the requested channels' });
    }

    console.log(`[SSE] Stream started: user ${userId} on channels: ${validChannels.join(',')}`);

    // Set headers for SSE
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no' // Prevent buffering in Nginx or similar
    });
    res.flushHeaders(); // Explicitly send headers immediately
    res.write(': connected\n\n'); // Send initial comment so HTTP clients like Thunder Client know the connection is established

    // Replay missed events if Last-Event-ID is provided
    const lastEventId = req.headers['last-event-id'];
    if (lastEventId) {
      // Fetch events for valid channels that are newer than the Last-Event-ID
      const query = `
        SELECT * FROM events 
        WHERE channel = ANY($1) AND id > $2
        ORDER BY id ASC
      `;
      const replayEvents = await db.query(query, [validChannels, lastEventId]);

      replayEvents.rows.forEach(event => {
        res.write(sse.formatSSEMessage(event.event_type, event.payload, event.id));
      });
    }

    // Register the client connection with specific valid channels
    sse.addClient(userId, res, validChannels);
  } catch (err) {
    console.error('Error starting SSE stream:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/events/publish - publish an event to a channel
router.post('/publish', async (req, res) => {
  const { channel, eventType, payload } = req.body;

  if (!channel || !eventType || !payload) {
    return res.status(400).json({ error: 'channel, eventType, and payload are required' });
  }

  try {
    // Save event to database
    const insertResult = await db.query(
      'INSERT INTO events (channel, event_type, payload) VALUES ($1, $2, $3) RETURNING id',
      [channel, eventType, payload]
    );
    const eventId = insertResult.rows[0].id;

    // Push the event to all connected clients listening to this channel
    const sseMessage = sse.formatSSEMessage(eventType, payload, eventId);
    sse.broadcastToChannel(channel, sseMessage);

    // 202 Accepted with empty body
    res.status(202).end();
  } catch (err) {
    console.error('Error publishing event:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/events/channels/subscribe - register user to a channel
router.post('/channels/subscribe', async (req, res) => {
  const { userId, channel } = req.body;
  if (!userId || !channel) {
    return res.status(400).json({ error: 'userId and channel are required' });
  }

  try {
    await db.query(
      'INSERT INTO user_subscriptions (user_id, channel) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, channel]
    );
    res.status(201).json({
      status: 'subscribed',
      userId: parseInt(userId),
      channel
    });
  } catch (err) {
    console.error('Error subscribing:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/events/channels/unsubscribe - unregister user from channel
router.post('/channels/unsubscribe', async (req, res) => {
  const { userId, channel } = req.body;
  if (!userId || !channel) {
    return res.status(400).json({ error: 'userId and channel are required' });
  }

  try {
    await db.query(
      'DELETE FROM user_subscriptions WHERE user_id = $1 AND channel = $2',
      [userId, channel]
    );
    res.status(200).json({
      status: 'unsubscribed',
      userId: parseInt(userId),
      channel
    });
  } catch (err) {
    console.error('Error unsubscribing:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/events/history - get history for a channel (paginated)
router.get('/history', async (req, res) => {
  const { channel, afterId, limit = 50 } = req.query;
  if (!channel) {
    return res.status(400).json({ error: 'channel query parameter is required' });
  }

  try {
    let query = 'SELECT * FROM events WHERE channel = $1';
    const params = [channel];

    if (afterId) {
      query += ' AND id > $2';
      params.push(afterId);
    }

    query += ' ORDER BY id ASC LIMIT $' + (params.length + 1);
    params.push(parseInt(limit));

    const result = await db.query(query, params);

    const formattedEvents = result.rows.map(row => ({
      id: parseInt(row.id),
      channel: row.channel,
      eventType: row.event_type,
      payload: row.payload,
      createdAt: row.created_at
    }));

    res.json({ events: formattedEvents });
  } catch (err) {
    console.error('Error fetching history:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/events/status - Active connections and server health
router.get('/status', (req, res) => {
  let totalConnections = 0;
  sse.clients.forEach(client => {
    totalConnections++;
  });

  res.json({
    status: 'up',
    totalConnections
  });
});

module.exports = router;
