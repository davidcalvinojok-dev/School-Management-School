require('dotenv').config({ override: true });

const app = require('./app');
const pool = require('./config/db');
const env = require('./config/env');

let server;

async function start() {
  await pool.query('SELECT 1');
  server = app.listen(env.PORT, () => {
    console.log(`School Management API listening on port ${env.PORT}`);
    console.log(`Connected to MySQL database "${env.DB_NAME}" at ${env.DB_HOST}:${env.DB_PORT}.`);
  });
}

start().catch(async (error) => {
  console.error('Unable to connect to MySQL. Check that XAMPP MySQL is running and the .env credentials are correct.');
  console.error(error.code || error.name || 'Database connection error');
  process.exitCode = 1;
  await pool.end();
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);

  if (!server) {
    await pool.end();
    return;
  }

  server.close(async (serverError) => {
    try {
      await pool.end();
    } catch (poolError) {
      console.error('Failed to close the database pool.');
      process.exitCode = 1;
    }

    if (serverError) {
      console.error('Failed to close the HTTP server.');
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection; shutting down.');
  console.error(error instanceof Error ? error.name : 'Unknown error');
  process.exitCode = 1;
  void shutdown('unhandledRejection');
});
