import { json } from '@sveltejs/kit';
import { isStravaConfigured, readSession } from '#lib/server/strava.js';

export const GET = ({ cookies }: import('./$types').RequestEvent) => {
	const session = readSession(cookies);
	return json(
		{
			isConfigured: isStravaConfigured(),
			isConnected: Boolean(session),
			athleteId: session?.athleteId ?? null
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
