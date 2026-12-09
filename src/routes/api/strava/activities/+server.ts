import { json } from '@sveltejs/kit';
import { authorizedSession, clearSession, isSameOrigin, writeSession } from '#lib/server/strava.js';
import { normalizeStravaActivity } from '#lib/strava.js';
import type { ImportedActivity } from '#lib/training.js';

export const POST = async ({ cookies, request, fetch }: import('./$types').RequestEvent) => {
	const headers = { 'Cache-Control': 'private, no-store' };
	if (!isSameOrigin(request))
		return json({ error: 'Invalid request origin.' }, { status: 403, headers });
	try {
		const session = await authorizedSession(cookies, fetch);
		if (!session) return json({ error: 'Connect Strava first.' }, { status: 401, headers });
		if (session.lastSyncAt && Date.now() - session.lastSyncAt < 60000)
			return json(
				{ error: 'Please wait a minute before syncing again.' },
				{ status: 429, headers }
			);
		const since = Math.floor(Date.now() / 1000) - 180 * 86400;
		const activities: ImportedActivity[] = [];
		let isComplete = false;
		for (let page = 1; page <= 10; page++) {
			const params = new URLSearchParams({
				after: String(since),
				per_page: '100',
				page: String(page)
			});
			const response = await fetch(
				`https://www.strava.com/api/v3/athlete/activities?${params.toString()}`,
				{
					headers: { Authorization: `Bearer ${session.accessToken}` },
					signal: AbortSignal.timeout(15000)
				}
			);
			if (response.status === 401) {
				clearSession(cookies);
				return json(
					{ error: 'Strava access expired or was revoked. Reconnect your account.' },
					{ status: 401, headers }
				);
			}
			if (response.status === 429)
				return json(
					{ error: 'Strava rate limit reached. Try again later.' },
					{ status: 429, headers }
				);
			if (!response.ok) throw new Error('Strava is temporarily unavailable.');
			const items: unknown = await response.json();
			if (!Array.isArray(items)) throw new Error('Unexpected activity response.');
			for (const item of items) {
				const activity = normalizeStravaActivity(item);
				if (activity) activities.push(activity);
			}
			if (items.length < 100) {
				isComplete = true;
				break;
			}
		}
		if (!isComplete)
			return json(
				{ error: 'More than 1,000 activities in the sync window. No partial import was saved.' },
				{ status: 422, headers }
			);
		writeSession(cookies, { ...session, lastSyncAt: Date.now() });
		return json(
			{ activities, athleteId: session.athleteId, since, syncedAt: new Date().toISOString() },
			{ headers }
		);
	} catch (error) {
		if (error instanceof Error && error.cause === 'strava-authorization') {
			clearSession(cookies);
			return json(
				{ error: 'Strava authorization was revoked or expired. Connect again.' },
				{ status: 401, headers }
			);
		}
		return json(
			{
				error:
					'Could not sync Strava. Reconnect if this persists. Your existing logs are unchanged.'
			},
			{ status: 502, headers }
		);
	}
};
