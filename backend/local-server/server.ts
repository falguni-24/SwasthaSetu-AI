import http from 'node:http';
import { ensureLocalDemoReady, handleLocalHttpRequest } from './router';

void ensureLocalDemoReady();

const PORT = Number(process.env.PORT ?? 3001);

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') headers[k] = v;
    else if (Array.isArray(v)) headers[k] = v.join(',');
  }

  const queryParams: Record<string, string> = {};
  parsedUrl.searchParams.forEach((val, key) => {
    queryParams[key] = val;
  });

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const rawBuffer = Buffer.concat(chunks);

  const response = await handleLocalHttpRequest({
    method: req.method ?? 'GET',
    path: parsedUrl.pathname,
    queryParams,
    headers,
    rawBuffer,
    sourceIp: '127.0.0.1',
  });

  res.writeHead(response.statusCode, response.headers);
  res.end(response.body);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[SwasthaSetu AI local API] Listening on http://127.0.0.1:${PORT}`);
});
