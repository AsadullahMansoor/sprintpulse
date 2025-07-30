import { createApp } from './app.js';

async function main() {
  const { server, config, logger } = await createApp();
  server.listen(config.port, config.host, () => {
    logger.info('server_started', {
      url: `http://${config.host}:${config.port}`,
      env: config.env
    });
  });

  const shutdown = () => {
    logger.info('server_stopping');
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
