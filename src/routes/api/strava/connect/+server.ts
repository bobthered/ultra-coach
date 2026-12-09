import { randomBytes } from 'node:crypto';
import { redirect, error } from '@sveltejs/kit';
import { STRAVA_CLIENT_ID } from '$app/env/private';
import { appOrigin, cookieOptions, isStravaConfigured, STATE_COOKIE } from '#lib/server/strava.js';

export const GET = ({ cookies }: import('./$types').RequestEvent) => {
	if (!isStravaConfigured())
		error(503, 'Strava is not configured. See the server setup in README.md.');
	const state = randomBytes(32).toString('base64url');
	cookies.set(STATE_COOKIE, state, { ...cookieOptions(), maxAge: 600 });
	const params = new URLSearchParams({
		client_id: STRAVA_CLIENT_ID,
		redirect_uri: `${appOrigin()}/api/strava/callback`,
		response_type: 'code',
		scope: 'activity:read_all',
		approval_prompt: 'auto',
		state
	});
	redirect(302, `https://www.strava.com/oauth/authorize?${params.toString()}`);
};
