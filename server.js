import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT precisa ser um número entre 1 e 65535.');
}

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
};

function respond(response, status, message) {
  response.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(message);
}

function parseByteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) {
    return null;
  }

  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return null;
    }

    return { start: Math.max(size - suffixLength, 0), end: size - 1 };
  }

  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : size - 1;
  if (
    !Number.isSafeInteger(start)
    || !Number.isSafeInteger(end)
    || start >= size
    || end < start
  ) {
    return null;
  }

  return { start, end: Math.min(end, size - 1) };
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    respond(response, 400, 'Requisição inválida.');
    return;
  }

  if (pathname === '/') {
    pathname = '/index.html';
  }

  const segments = pathname.split(/[\\/]+/).filter(Boolean);
  if (
    segments.some((segment) => segment.startsWith('.')
      || segment.toLowerCase() === 'node_modules'
      || segment.toLowerCase() === 'dist')
    || segments.length === 1 && segments[0] === 'server.js'
  ) {
    respond(response, 404, 'Não encontrado.');
    return;
  }

  const filePath = resolve(root, `.${pathname}`);
  const relativePath = relative(root, filePath);
  if (
    relativePath === ''
    || relativePath.startsWith(`..${sep}`)
    || isAbsolute(relativePath)
  ) {
    respond(response, 404, 'Não encontrado.');
    return;
  }

  const contentType = contentTypes[extname(filePath).toLowerCase()];
  if (!contentType) {
    respond(response, 404, 'Não encontrado.');
    return;
  }

  try {
    const file = await stat(filePath);
    if (!file.isFile()) {
      respond(response, 404, 'Não encontrado.');
      return;
    }

    const rangeHeader = request.headers.range;
    const range = rangeHeader ? parseByteRange(rangeHeader, file.size) : null;
    if (rangeHeader && !range) {
      response.writeHead(416, {
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes */${file.size}`,
      });
      response.end();
      return;
    }

    const start = range ? range.start : 0;
    const end = range ? range.end : file.size - 1;
    response.writeHead(range ? 206 : 200, {
      'Content-Type': contentType,
      'Content-Length': range ? end - start + 1 : file.size,
      'Accept-Ranges': 'bytes',
      ...(range ? { 'Content-Range': `bytes ${start}-${end}/${file.size}` } : {}),
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    if (file.size === 0) {
      response.end();
      return;
    }

    const stream = createReadStream(filePath, range ? { start, end } : undefined);
    stream.on('error', (error) => {
      console.error(`Erro ao ler ${pathname}:`, error);
      if (response.headersSent) {
        response.destroy();
      } else {
        respond(response, 500, 'Erro interno do servidor.');
      }
    });
    stream.pipe(response);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      respond(response, 404, 'Não encontrado.');
      return;
    }

    console.error(`Erro ao servir ${pathname}:`, error);
    if (response.headersSent) {
      response.destroy();
    } else {
      respond(response, 500, 'Erro interno do servidor.');
    }
  }
});

server.on('error', (error) => {
  console.error('Não foi possível iniciar o servidor:', error);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log(`Site disponível em http://${host}:${port}`);
});
