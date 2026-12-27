import mongoose from 'mongoose';
import { env } from '../config/env';
import { User } from '../models/User';
import { DocumentModel } from '../models/Document';

async function clearDatabase() {
  try {
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 8000 });
    const [docRes, userRes] = await Promise.all([
      DocumentModel.deleteMany({}),
      User.deleteMany({}),
    ]);
    console.log(
      `Cleared database: deleted ${docRes.deletedCount} documents and ${userRes.deletedCount} users.`
    );
  } catch (err) {
    console.error('Could not clear database:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

void clearDatabase();
