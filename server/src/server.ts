import { connectDB } from './config/db';
import { env } from './config/env';
import { createApp } from './app';
import { seedDemoDatabase } from './utils/seedData';

async function startServer() {
  try {
    await connectDB(env.mongodbUri);
    console.log('Connected to MongoDB');

    if (env.seedDemoData) {
      await seedDemoDatabase();
    }

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`Ajaia Docs API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
