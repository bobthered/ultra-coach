import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';

const worker = self as unknown as ServiceWorkerGlobalScope;
const cacheName = `ultra-coach-${version}`;
const shell = new URL('./', worker.registration.scope).href;
const urls = [
	...new Set([
		shell,
		...[...assets, ...immutable, ...prerendered].map(
			({ path }) => new URL(path, worker.registration.scope).href
		)
	])
];

worker.addEventListener('install', (event) => {
	event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(urls)));
});

worker.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const names = await caches.keys();
			await Promise.all(
				names
					.filter((name) => name.startsWith('ultra-coach-') && name !== cacheName)
					.map((name) => caches.delete(name))
			);
			await worker.clients.claim();
		})()
	);
});

worker.addEventListener('message', (event) => {
	if (event.data === 'SKIP_WAITING') void worker.skipWaiting();
});

worker.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== worker.location.origin) return;
	if (request.mode === 'navigate') {
		event.respondWith(
			(async () => {
				try {
					return await fetch(request);
				} catch {
					const cache = await caches.open(cacheName);
					// Serve the requested page, never a different route's app shell.
					const cached = await cache.match(url.origin + url.pathname);
					return (
						cached ??
						new Response('Open Ultra Coach once online to enable offline access.', { status: 503 })
					);
				}
			})()
		);
	} else if (urls.includes(url.href)) {
		event.respondWith(
			(async () => {
				const cache = await caches.open(cacheName);
				// These whitelisted, public build assets are identical across request headers.
				// Module requests can carry Origin while install-time precache requests do not.
				return (await cache.match(url.href, { ignoreVary: true })) ?? fetch(request);
			})()
		);
	}
});
