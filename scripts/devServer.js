#!/usr/bin/env node
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import path from 'node:path';

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const rootDir = process.cwd();
const port = Number(process.env.PORT ?? 5173);

const getCandidatePaths = (requestPath) => {
  const sanitized = decodeURIComponent(requestPath.split('?')[0]);
  if (sanitized === '/' || sanitized === '') {
    return [path.join(rootDir, 'public', 'index.html')];
  }

  const relative = sanitized.replace(/^\/+/, '');
  return [
    path.join(rootDir, relative),
    path.join(rootDir, 'public', relative)
  ];
};

const fileExists = async (filepath) => {
  try {
    await access(filepath);
    const fileStat = await stat(filepath);
    return fileStat.isFile();
  } catch (error) {
    return false;
  }
};

const serveFile = (filepath, res) => {
  const stream = createReadStream(filepath);
  stream.on('error', () => {
    res.writeHead(500);
    res.end('Internal server error');
  });

  const extension = path.extname(filepath);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[extension] ?? 'application/octet-stream'
  });
  stream.pipe(res);
};

const server = http.createServer(async (req, res) => {
  if (!req.url) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  const candidates = getCandidatePaths(req.url);
  for (const filepath of candidates) {
    if (await fileExists(filepath)) {
      serveFile(filepath, res);
      return;
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(port, () => {
  console.log(`Dev server running at http://localhost:${port}`);
});
