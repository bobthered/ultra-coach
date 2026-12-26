import { MONGODB_URI, MONGODB_DB, BETTER_AUTH_URL, BETTER_AUTH_SECRET } from '$app/env/private';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { MongoClient } from 'mongodb';

type Snapshot = { _id: string; revision: number; payload: string; updatedAt: Date };
const connect = (uri: string, baseURL: string, secret: string) => {
	const client = new MongoClient(uri, {
		maxPoolSize: 5,
		serverSelectionTimeoutMS: 6000,
		socketTimeoutMS: 12000
	});
	const db = client.db(MONGODB_DB || 'ultra_coach');
	const auth = betterAuth({
		appName: 'Ultra Coach',
		baseURL,
		secret,
		database: mongodbAdapter(db, { client }),
		emailAndPassword: { enabled: true, minPasswordLength: 12 },
		rateLimit: { enabled: true, storage: 'database' },
		telemetry: { enabled: false }
	});
	return { auth, origin: new URL(baseURL).origin, training: db.collection<Snapshot>('training') };
};
let connection: ReturnType<typeof connect> | undefined;
export const accounts = () => {
	if (!MONGODB_URI || !BETTER_AUTH_URL || !BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32)
		return null;
	return (connection ??= connect(MONGODB_URI, BETTER_AUTH_URL, BETTER_AUTH_SECRET));
};
