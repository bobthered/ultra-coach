import { dev as isDev, version } from '$app/env';
import { resolve } from '$app/paths';

export const pwa = $state({
	version,
	isOfflineReady: false,
	isUpdateReady: false,
	isUpdateBlocked: false,
	isApplying: false,
	isChecking: false,
	updateMessage: ''
});

let registration: ServiceWorkerRegistration | undefined;
let pendingWorker: ServiceWorker | null = null;
let isReloadPending = false;
let isReloading = false;
let lastCheck = 0;

export const applyPwaUpdate = () => {
	if (pwa.isUpdateBlocked || pwa.isApplying || isReloading) return;
	if (isReloadPending) {
		isReloading = true;
		window.location.reload();
		return;
	}
	const waiting = registration?.waiting ?? pendingWorker;
	if (!waiting || waiting.state !== 'installed') return;
	pwa.isApplying = true;
	waiting.postMessage('SKIP_WAITING');
};

export const checkPwaUpdate = async (isManual = false) => {
	if (!registration || pwa.isChecking) return;
	if (!navigator.onLine) {
		if (isManual) pwa.updateMessage = 'Connect to the internet to check for updates.';
		return;
	}
	if (!isManual && (document.visibilityState === 'hidden' || Date.now() - lastCheck < 60_000))
		return;
	pwa.isChecking = true;
	lastCheck = Date.now();
	try {
		await registration.update();
		if (isManual)
			pwa.updateMessage = registration.installing
				? 'Downloading the update…'
				: 'Update check complete.';
	} catch {
		if (isManual) pwa.updateMessage = 'Could not check for updates. Try again when connected.';
	} finally {
		pwa.isChecking = false;
	}
};

export const startPwa = () => {
	if (isDev || !('serviceWorker' in navigator)) return;
	let isStopped = false;
	let isControlled = Boolean(navigator.serviceWorker.controller);
	const observers: [ServiceWorker, () => void][] = [];
	const observe = () => {
		if (!registration) return;
		pwa.isOfflineReady = registration.active?.state === 'activated';
		if (registration.waiting) {
			pendingWorker = registration.waiting;
			pwa.isUpdateReady = true;
		}
		const installing = registration.installing;
		if (!installing || observers.some(([worker]) => worker === installing)) return;
		const stateChange = () => {
			if (isStopped || !registration) return;
			pwa.isOfflineReady = registration.active?.state === 'activated';
			// waiting can still be null during the installed statechange event.
			if (installing.state === 'installed' && (registration.active || isControlled)) {
				pendingWorker = installing;
				pwa.isUpdateReady = true;
			}
			if (installing.state === 'redundant' && pendingWorker === installing) {
				pendingWorker = null;
				pwa.isUpdateReady = false;
				pwa.isApplying = false;
			}
		};
		observers.push([installing, stateChange]);
		installing.addEventListener('statechange', stateChange);
		stateChange();
	};
	const controllerChange = () => {
		pwa.isOfflineReady = true;
		if (isControlled || pwa.isApplying) {
			isReloadPending = true;
			pwa.isApplying = false;
			pwa.isUpdateReady = true;
			applyPwaUpdate();
		}
		isControlled = true;
	};
	const resume = () => {
		void checkPwaUpdate();
	};
	navigator.serviceWorker.addEventListener('controllerchange', controllerChange);
	window.addEventListener('focus', resume);
	window.addEventListener('online', resume);
	document.addEventListener('visibilitychange', resume);
	const timer = window.setInterval(resume, 5 * 60_000);
	void navigator.serviceWorker
		.register(`${resolve('/')}service-worker.js`, {
			type: 'module',
			updateViaCache: 'none'
		})
		.then((current) => {
			if (isStopped) return;
			registration = current;
			current.addEventListener('updatefound', observe);
			observe(); // Include workers that started installing before register() resolved.
			void checkPwaUpdate();
		})
		.catch(() => {
			if (!isStopped)
				pwa.updateMessage =
					'Offline setup is unavailable. Check your connection and reopen the app.';
		});
	return () => {
		isStopped = true;
		window.clearInterval(timer);
		window.removeEventListener('focus', resume);
		window.removeEventListener('online', resume);
		document.removeEventListener('visibilitychange', resume);
		navigator.serviceWorker.removeEventListener('controllerchange', controllerChange);
		registration?.removeEventListener('updatefound', observe);
		for (const [worker, callback] of observers) worker.removeEventListener('statechange', callback);
	};
};
