import { redirect } from '@sveltejs/kit';
import {
	appOrigin,
	cookieOptions,
	exchangeToken,
	isStravaConfigured,
	STATE_COOKIE,
	writeSession
} from '#lib/server/strava.js';

export const GET = async ({ cookies, url, fetch }: import('./$types').RequestEvent) => {
	const state = cookies.get(STATE_COOKIE);
	cookies.delete(STATE_COOKIE, { path: cookieOptions().path });
	if (
		!isStravaConfigured() ||
		!state ||
		state !== url.searchParams.get('state') ||
		url.searchParams.has('error') ||
		!url.searchParams.get('scope')?.split(',').includes('activity:read_all') ||
		!url.searchParams.get('code')
	)
		redirect(303, '/?strava=authorization-failed');
	try {
		const token = await exchangeToken(
			{ grant_type: 'authorization_code', code: url.searchParams.get('code')! },
			fetch
		);
		if (!token.athlete || !Number.isSafeInteger(token.athlete.id))
			throw new Error('Missing athlete.');
		writeSession(cookies, {
			accessToken: token.access_token!,
			refreshToken: token.refresh_token!,
			expiresAt: token.expires_at!,
			athleteId: token.athlete.id,
			athleteName: token.athlete.firstname ?? '',
			issuedAt: Date.now()
		});
	} catch {
		redirect(303, `${appOrigin()}/?strava=authorization-failed`);
	}
	redirect(303, `${appOrigin()}/?strava=connected`);
};
