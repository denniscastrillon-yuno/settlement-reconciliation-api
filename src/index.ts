import { buildServer } from './interfaces/server.js';

async function main() {
  const port = parseInt(process.env.PORT || '3000', 10);
  const app = await buildServer();

  try {
    await app.listen({ port, host: '0.0.0.0' });
    console.log(`Server running at http://localhost:${port}`);
    console.log(`Swagger docs at http://localhost:${port}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
