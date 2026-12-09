import { json } from '@sveltejs/kit';
import { authorizedSession, clearSession, isSameOrigin } from '#lib/server/strava.js';

export const POST = async ({ cookies, request, fetch }: import('./$types').RequestEvent) => {
	if (!isSameOrigin(request)) return json({ error: 'Invalid request origin.' }, { status: 403 });
	try {
		const session = await authorizedSession(cookies, fetch);
		if (session) {
			const response = await fetch('https://www.strava.com/oauth/deauthorize', {
				method: 'POST',
				headers: { Authorization: `Bearer ${session.accessToken}` },
				signal: AbortSignal.timeout(10000)
			});
			if (!response.ok && response.status !== 401) throw new Error('Deauthorization failed.');
		}
	} catch (error) {
		if (error instanceof Error && error.cause === 'strava-authorization') {
			clearSession(cookies);
			return json({ isConnected: false }, { headers: { 'Cache-Control': 'private, no-store' } });
		}
		return json(
			{
				error:
					'Could not revoke access. Try again, or revoke Ultra Coach in Strava Settings → My Apps.'
			},
			{ status: 502 }
		);
	}
	clearSession(cookies);
	return json({ isConnected: false }, { headers: { 'Cache-Control': 'private, no-store' } });
};
