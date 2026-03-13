// Manages active SSE connections
// Structure: Set of { res: Response, userId: number, channels: string[] }
const clients = new Set();

function addClient(userId, res, channels) {
  const client = { res, userId, channels };
  clients.add(client);

  // Cleanup on close
  res.on('close', () => {
    removeClient(client);
  });
}

function removeClient(client) {
  clients.delete(client);
}

// Format an SSE message. id is optional.
function formatSSEMessage(eventType, payload, id) {
  let msg = '';
  if (id) msg += `id: ${id}\n`;
  if (eventType) msg += `event: ${eventType}\n`;
  msg += `data: ${JSON.stringify(payload)}\n\n`;
  return msg;
}

// Send event to all connected clients listening to a specific channel
function broadcastToChannel(channel, sseMessage) {
  clients.forEach(client => {
    if (client.channels.includes(channel)) {
      client.res.write(sseMessage);
    }
  });
}

// Heartbeat to keep connections alive
setInterval(() => {
  clients.forEach((client) => {
    client.res.write(': heartbeat\n\n');
  });
}, 30000); // 30 seconds

module.exports = {
  clients,
  addClient,
  removeClient,
  formatSSEMessage,
  broadcastToChannel
};
