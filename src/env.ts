import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
	STRAVA_CLIENT_ID: { schema: optional },
	STRAVA_CLIENT_SECRET: { schema: optional },
	STRAVA_SESSION_SECRET: { schema: optional },
	APP_ORIGIN: { schema: optional }
});
