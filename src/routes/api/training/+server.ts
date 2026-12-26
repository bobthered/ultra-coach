import { json } from '@sveltejs/kit';
import { accounts } from '#lib/server/accounts.js';
import { parseBackup } from '#lib/training/training.js';
import type { RequestHandler } from './$types';

export const prerender = false;
const conflict = () => json({ conflict: true }, { status: 409 });
const handle: RequestHandler = async ({ request, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	try {
		const store = accounts();
		if (!store) return json({ enabled: false });
		if (request.method === 'PUT' && request.headers.get('origin') !== store.origin)
			return json({}, { status: 403 });
		const session = await store.auth.api.getSession({ headers: request.headers });
		if (!session)
			return json({ enabled: true, user: null }, { status: request.method === 'GET' ? 200 : 401 });
		const { id, email } = session.user;
		if (request.method === 'GET') {
			const row = await store.training.findOne({ _id: id });
			if (
				row &&
				request.headers.get('x-account-id') === id &&
				request.headers.get('x-known-revision') === String(row.revision)
			)
				return new Response(null, { status: 204 });
			return json({
				enabled: true,
				user: { id, email },
				revision: row?.revision ?? 0,
				updatedAt: row?.updatedAt ?? null,
				payload: row?.payload ?? null
			});
		}
		const revision = Number(request.headers.get('if-match'));
		if (
			request.headers.get('x-account-id') !== id ||
			!request.headers.has('if-match') ||
			!Number.isSafeInteger(revision) ||
			revision < 0
		)
			return conflict();
		const raw = await request.text();
		if (Buffer.byteLength(raw) > 4000000) return json({}, { status: 413 });
		let payload: string;
		try {
			payload = JSON.stringify(parseBackup(raw));
		} catch {
			return json({}, { status: 400 });
		}
		const updatedAt = new Date();
		if (revision === 0) {
			try {
				await store.training.insertOne({ _id: id, revision: 1, payload, updatedAt });
			} catch (error) {
				if (error instanceof Error && 'code' in error && error.code === 11000) return conflict();
				throw error;
			}
		} else {
			const result = await store.training.updateOne(
				{ _id: id, revision },
				{ $set: { payload, updatedAt }, $inc: { revision: 1 } }
			);
			if (!result.matchedCount) return conflict();
		}
		return json({ enabled: true, user: { id, email }, revision: revision + 1, updatedAt, payload });
	} catch {
		return json({ message: 'Sync unavailable.' }, { status: 503 });
	}
};
export const GET = handle;
export const PUT = handle;
