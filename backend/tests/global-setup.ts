import { execSync } from 'child_process';
import path from 'path';

/** Push the Prisma schema to the separate SQLite test database (prisma/test.db). */
export default function globalSetup() {
  const root = path.resolve(__dirname, '..');
  execSync('npx prisma db push --skip-generate --accept-data-loss', {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: 'file:./test.db', NODE_ENV: 'test' },
  });
}
