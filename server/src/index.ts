import http from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const LIVE_EXECUTION_ENABLED = process.env.LIVE_EXECUTION_ENABLED === 'true';

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');

  if (req.url === '/api/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'ok', liveExecutionEnabled: LIVE_EXECUTION_ENABLED }));
    return;
  }

  if (req.url === '/api/signals/latest') {
    res.writeHead(200);
    res.end(JSON.stringify({ available: false, direction: 'WAIT', reason: 'MARKET_FEED_UNCONFIGURED' }));
    return;
  }

  if (req.url === '/api/orders/execute' && req.method === 'POST') {
    res.writeHead(403);
    res.end(JSON.stringify({ error: 'LIVE_EXECUTION_DISABLED' }));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'NOT_FOUND' }));
});

server.listen(PORT, () => {
  console.log(`NEXORA API listening on http://localhost:${PORT}`);
});
