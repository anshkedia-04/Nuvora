import mongoose from 'mongoose';

let cachedConnection: typeof mongoose | null = null;
let cachedPromise: Promise<typeof mongoose> | null = null;
let cachedUri: string | null = null;

export async function connectDB(uri: string): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);

  // Reuse an active connection for the same URI (critical for Vercel serverless warm invocations)
  if (
    cachedConnection &&
    cachedUri === uri &&
    mongoose.connection.readyState === 1
  ) {
    return cachedConnection;
  }

  if (cachedPromise && cachedUri === uri) {
    return cachedPromise;
  }

  cachedUri = uri;
  cachedPromise = mongoose
    .connect(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    })
    .then((conn) => {
      cachedConnection = conn;
      return conn;
    })
    .catch((err) => {
      cachedPromise = null;
      cachedConnection = null;
      throw err;
    });

  return cachedPromise;
}

export async function disconnectDB(): Promise<void> {
  cachedPromise = null;
  cachedConnection = null;
  cachedUri = null;
  await mongoose.disconnect();
}
