import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { seedDemoDatabase } from './seedData';

async function runSeed() {
  try {
    await connectDB(env.mongodbUri);
    await seedDemoDatabase({ forceReset: true });
    console.log('Demo users and documents seeded successfully.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

runSeed();
