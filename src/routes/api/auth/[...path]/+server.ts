import { json } from '@sveltejs/kit';
import { accounts } from '#lib/server/accounts.js';
import type { RequestHandler } from './$types';
export const prerender = false;
export const POST: RequestHandler = async ({ request, params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!['sign-in/email', 'sign-up/email', 'sign-out'].includes(params.path))
		return json({}, { status: 404 });
	try {
		const store = accounts();
		if (!store) return json({ message: 'Accounts are not configured.' }, { status: 503 });
		if (request.headers.get('origin') !== store.origin) return json({}, { status: 403 });
		return await store.auth.handler(request);
	} catch {
		return json({ message: 'Accounts unavailable.' }, { status: 503 });
	}
};
