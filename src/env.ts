import { defineEnvVars } from '@sveltejs/kit/env';
const optional = { schema: (value: string | undefined) => value?.trim() || undefined };
export const variables = defineEnvVars({
	MONGODB_URI: optional,
	MONGODB_DB: optional,
	BETTER_AUTH_SECRET: optional,
	BETTER_AUTH_URL: optional
});
