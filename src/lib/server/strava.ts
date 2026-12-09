import {
	STRAVA_CLIENT_ID,
	STRAVA_CLIENT_SECRET,
	STRAVA_SESSION_SECRET,
	APP_ORIGIN
} from '$app/env/private';
import type { Cookies } from '@sveltejs/kit';
import { seal, unseal } from './strava-crypto.js';

export const SESSION_COOKIE = 'ultra-coach-strava';
export const STATE_COOKIE = 'ultra-coach-strava-state';
const cookiePath = '/api/strava';
export type StravaSession = {
	accessToken: string;
	refreshToken: string;
	expiresAt: number;
	athleteId: number;
	athleteName: string;
	issuedAt: number;
	lastSyncAt?: number;
};

export const isStravaConfigured = () => {
	try {
		const origin = new URL(APP_ORIGIN);
		return Boolean(
			STRAVA_CLIENT_ID &&
			STRAVA_CLIENT_SECRET &&
			Buffer.from(STRAVA_SESSION_SECRET, 'base64').length === 32 &&
			origin.origin === APP_ORIGIN &&
			(origin.protocol === 'https:' ||
				(origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)))
		);
	} catch {
		return false;
	}
};

export const appOrigin = () => APP_ORIGIN;
export const cookieOptions = () => ({
	path: cookiePath,
	httpOnly: true,
	sameSite: 'lax' as const,
	secure: APP_ORIGIN.startsWith('https://')
});
export const clearSession = (cookies: Cookies) =>
	cookies.delete(SESSION_COOKIE, { path: cookiePath });
export const writeSession = (cookies: Cookies, session: StravaSession) =>
	cookies.set(SESSION_COOKIE, seal(session, STRAVA_SESSION_SECRET), {
		...cookieOptions(),
		maxAge: 60 * 60 * 24 * 30
	});
export const readSession = (cookies: Cookies): StravaSession | null => {
	try {
		const cookie = cookies.get(SESSION_COOKIE);
		if (!cookie || !isStravaConfigured()) return null;
		const value = unseal(cookie, STRAVA_SESSION_SECRET) as StravaSession;
		if (
			!value ||
			typeof value.accessToken !== 'string' ||
			typeof value.refreshToken !== 'string' ||
			!Number.isFinite(value.expiresAt) ||
			!Number.isSafeInteger(value.athleteId) ||
			typeof value.athleteName !== 'string' ||
			!Number.isFinite(value.issuedAt) ||
			Date.now() - value.issuedAt > 30 * 86400000
		)
			return null;
		return value;
	} catch {
		return null;
	}
};

type TokenResponse = {
	access_token?: string;
	refresh_token?: string;
	expires_at?: number;
	athlete?: { id: number; firstname?: string };
};
export const exchangeToken = async (
	fields: Record<string, string>,
	fetcher: typeof fetch
): Promise<TokenResponse> => {
	const response = await fetcher('https://www.strava.com/oauth/token', {
		method: 'POST',
		body: new URLSearchParams({
			client_id: STRAVA_CLIENT_ID,
			client_secret: STRAVA_CLIENT_SECRET,
			...fields
		}),
		signal: AbortSignal.timeout(15000)
	});
	if (!response.ok)
		throw new Error('Strava authorization failed. Reconnect your account.', {
			cause:
				response.status === 400 || response.status === 401
					? 'strava-authorization'
					: 'strava-unavailable'
		});
	const value = (await response.json()) as TokenResponse;
	if (
		typeof value.access_token !== 'string' ||
		typeof value.refresh_token !== 'string' ||
		!Number.isFinite(value.expires_at)
	)
		throw new Error('Strava returned an invalid token response.');
	return value;
};

export const authorizedSession = async (cookies: Cookies, fetcher: typeof fetch) => {
	let session = readSession(cookies);
	if (!session) return null;
	if (session.expiresAt < Date.now() / 1000 + 120) {
		const token = await exchangeToken(
			{ grant_type: 'refresh_token', refresh_token: session.refreshToken },
			fetcher
		);
		session = {
			...session,
			accessToken: token.access_token!,
			refreshToken: token.refresh_token!,
			expiresAt: token.expires_at!
		};
		writeSession(cookies, session);
	}
	return session;
};

export const isSameOrigin = (request: Request) => request.headers.get('origin') === APP_ORIGIN;
