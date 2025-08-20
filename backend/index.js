// ESM
import Fastify from 'fastify';
import routes from './src/routes/index.js';
import cors from '@fastify/cors';
import dotenv from 'dotenv';
import knex from './src/db/index.js';

dotenv.config();

/**
 * @type {import('fastify').FastifyInstance} Instance of Fastify
 */
const fastify = Fastify({
  logger: true
});

await fastify.register(cors, {
  origin: true,
});

fastify.register(routes);

// run migrations on boot
try {
  const config = (await import('./knexfile.js')).default;
  const { default: knexFactory } = await import('knex');
  const migrator = knexFactory(config.development);
  await migrator.migrate.latest();
  await migrator.destroy();
} catch (e) {
  fastify.log.error(e, 'Failed to run migrations');
}

fastify.listen({ port: process.env.PORT || 3001, host: '0.0.0.0' }, function (err, address) {
  if (err) {
    fastify.log.error(err)
    process.exit(1)
  }
  // Server is now listening on ${address}
})
