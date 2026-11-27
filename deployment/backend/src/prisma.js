import { PrismaClient } from '@prisma/client';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isTest =
  process.env.NODE_ENV === 'test' ||
  process.env.npm_lifecycle_event === 'test' ||
  (process.argv[1] && process.argv[1].includes('test'));

function resolveSqliteUrl(rawUrl, defaultFileName) {
  const targetUrl = rawUrl || `file:./prisma/${defaultFileName}`;
  if (!targetUrl.startsWith('file:')) {
    return targetUrl;
  }

  const cleanPath = targetUrl.replace(/^file:/, '');
  if (path.isAbsolute(cleanPath) && fs.existsSync(cleanPath)) {
    return `file:${cleanPath.replace(/\\/g, '/')}`;
  }

  const baseName = path.basename(cleanPath) || defaultFileName;
  const candidates = [
    path.resolve(process.cwd(), cleanPath),
    path.resolve(process.cwd(), 'prisma', baseName),
    path.resolve(__dirname, '../../prisma', baseName),
    path.resolve(__dirname, '../prisma', baseName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return `file:${candidate.replace(/\\/g, '/')}`;
    }
  }

  const fallback = path.resolve(__dirname, '../../prisma', baseName);
  return `file:${fallback.replace(/\\/g, '/')}`;
}

const activeUrl = isTest
  ? resolveSqliteUrl(process.env.DATABASE_URL_TEST, 'test.db')
  : resolveSqliteUrl(process.env.DATABASE_URL, 'dev.db');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: activeUrl,
    },
  },
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

export default prisma;
