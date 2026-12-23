import 'dotenv/config';
import { createServer } from 'http';
import { createApp } from './app';
import { initSocket } from './lib/socket';

const port = Number(process.env.PORT || 4000);
const app = createApp();
const server = createServer(app);
initSocket(server);

server.listen(port, () => {
  console.log(`BloodBridge backend listening on http://localhost:${port}`);
  console.log(`Health check: http://localhost:${port}/api/health`);
});
