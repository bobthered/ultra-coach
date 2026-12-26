import { STORAGE_KEY, parseBackup, type TrainingData } from '#lib/training/training.js';

type Link = { id: string; revision: number; isDirty: boolean };
type Cloud = {
	enabled: boolean;
	user?: { id: string; email: string } | null;
	revision?: number;
	updatedAt?: string;
	payload?: string | null;
};
const key = 'ultra-coach.sync.v1';
export const account = $state<{
	cloud: Cloud | null;
	link: Link | null;
	isBusy: boolean;
	error: string;
	isConflict: boolean;
	isWaiting: boolean;
}>({
	cloud: null,
	link: null,
	isBusy: false,
	error: '',
	isConflict: false,
	isWaiting: false
});
let timer: ReturnType<typeof setTimeout> | undefined;
let receive: ((data: TrainingData) => void) | undefined;
let canApply = () => false;
const local = () => localStorage.getItem(STORAGE_KEY);
let lastRead: string | null = null;
const writeLocal = (raw: string) => {
	if (local() !== lastRead)
		throw new Error('Another tab has changed your training. Reload before saving.');
	localStorage.setItem(STORAGE_KEY, raw);
	lastRead = raw;
};
const readLink = (): Link | null => {
	const raw = localStorage.getItem(key);
	if (!raw) return null;
	const link = JSON.parse(raw) as Link;
	if (
		!link ||
		typeof link.id !== 'string' ||
		!Number.isSafeInteger(link.revision) ||
		typeof link.isDirty !== 'boolean'
	)
		throw new Error('Invalid sync state.');
	return link;
};
const setLink = (link: Link | null) => {
	if (link) localStorage.setItem(key, JSON.stringify(link));
	else localStorage.removeItem(key);
	account.link = link;
};
const schedule = () => {
	clearTimeout(timer);
	timer = setTimeout(() => void sync(), 1200);
};
export const storeTraining = (data: TrainingData) => {
	const raw = JSON.stringify(data);
	const link = readLink();
	if (link) setLink({ ...link, isDirty: true });
	writeLocal(raw);
	if (link) schedule();
};
const request = async (path: string, init?: RequestInit) =>
	fetch('/api/' + path, { cache: 'no-store', signal: AbortSignal.timeout(20000), ...init });
const readCloud = async () => {
	const previous = account.cloud;
	const response = await request(
		'training',
		previous?.user && previous.revision && previous.payload
			? {
					headers: {
						'x-account-id': previous.user.id,
						'x-known-revision': String(previous.revision)
					}
				}
			: undefined
	);
	if (response.status === 204 && previous) return previous;
	if (!response.ok) throw new Error('Account unavailable. Your training stays on this device.');
	const cloud = (await response.json()) as Cloud;
	if (cloud.payload) parseBackup(cloud.payload);
	account.cloud = cloud;
	return cloud;
};
const apply = (cloud: Cloud) => {
	if (!cloud.payload || !cloud.user || !cloud.revision || !receive)
		throw new Error('No account backup available.');
	const data = parseBackup(cloud.payload);
	writeLocal(cloud.payload);
	setLink({ id: cloud.user.id, revision: cloud.revision, isDirty: false });
	account.isWaiting = false;
	account.isConflict = false;
	receive(data);
};
const upload = async (link: Link, raw: string) => {
	parseBackup(raw);
	const response = await request('training', {
		method: 'PUT',
		headers: {
			'content-type': 'application/json',
			'if-match': String(link.revision),
			'x-account-id': link.id
		},
		body: raw
	});
	if (response.status === 409) {
		await readCloud();
		account.isConflict = true;
		return;
	}
	if (response.status === 413)
		throw new Error(
			'This backup exceeds the 4 MB sync limit. Export a local backup in Device & backup.'
		);
	if (!response.ok) throw new Error('Could not save online. Your local changes are still here.');
	const cloud = (await response.json()) as Cloud;
	if (cloud.user?.id !== link.id || !cloud.revision) throw new Error('Sign in again to sync.');
	account.cloud = cloud;
	const isDirty = local() !== raw;
	setLink({ id: link.id, revision: cloud.revision, isDirty });
	account.isConflict = false;
	account.isWaiting = false;
	if (isDirty) schedule();
};
const run = async (task: () => Promise<void>) => {
	if (account.isBusy) return;
	account.isBusy = true;
	account.error = '';
	try {
		await task();
	} catch (error) {
		account.error =
			error instanceof Error && error.name === 'Error'
				? error.message
				: 'Unable to sync. Check your connection and try again.';
	} finally {
		account.isBusy = false;
	}
};
const reconcile = async () => {
	const cloud = await readCloud();
	const link = readLink();
	account.link = link;
	if (!link) return;
	if (cloud.user?.id !== link.id) {
		account.error = 'Sync paused. Sign in to the linked account or switch to device only.';
		return;
	}
	const raw = local();
	if (cloud.payload === raw && raw && cloud.revision) {
		setLink({ id: link.id, revision: cloud.revision, isDirty: false });
		account.isConflict = false;
		account.isWaiting = false;
		return;
	}
	if (raw !== lastRead)
		throw new Error('Your local copy changed in another tab. Reload to continue.');
	if (link.isDirty) {
		if (cloud.revision !== link.revision || !raw) {
			account.isConflict = true;
			return;
		}
		await upload(link, raw);
	} else if (cloud.revision !== link.revision || !raw) {
		if (!cloud.payload) {
			account.isConflict = true;
			return;
		}
		if (canApply()) apply(cloud);
		else account.isWaiting = true;
	}
};
export const sync = () => run(reconcile);
export const signIn = (email: string, password: string, isNew: boolean) =>
	run(async () => {
		const response = await request(isNew ? 'auth/sign-up/email' : 'auth/sign-in/email', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ email: email.trim(), password, ...(isNew ? { name: 'Runner' } : {}) })
		});
		if (!response.ok)
			throw new Error(
				response.status === 429
					? 'Too many attempts. Try again later.'
					: isNew
						? 'Could not create this account. Check your email or try signing in.'
						: 'Sign-in failed. Check your email and password.'
			);
		await reconcile();
	});
export const connectDevice = (source: 'device' | 'cloud', data: TrainingData) =>
	run(async () => {
		const cloud = account.cloud;
		if (!cloud?.user || cloud.revision === undefined) throw new Error('Sign in first.');
		if (source === 'device') {
			if (
				cloud.payload &&
				!window.confirm(
					'Replace the account backup with all races and logs on this device? Other devices will receive this copy.'
				)
			)
				return;
			const raw = JSON.stringify(data);
			writeLocal(raw);
			await upload({ id: cloud.user.id, revision: cloud.revision, isDirty: true }, raw);
		} else {
			if (
				local() &&
				!window.confirm(
					'Replace all local races and logs with the account backup? Export a device backup first if you want to keep both.'
				)
			)
				return;
			apply(cloud);
		}
	});
export const disconnect = () =>
	run(async () => {
		if (account.cloud?.user) {
			const response = await request('auth/sign-out', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{}'
			});
			if (!response.ok) throw new Error('Could not sign out. Reconnect and try again.');
			account.cloud = { enabled: true };
		}
		setLink(null);
		account.isConflict = false;
		account.isWaiting = false;
	});
export const watchTraining = (
	onReceive: (data: TrainingData) => void,
	isSafe: () => boolean,
	isAccountPage: boolean
) => {
	receive = onReceive;
	canApply = isSafe;
	const check = () => {
		if (account.link && navigator.onLine && !document.hidden) void sync();
	};
	const changed = (event: StorageEvent) => {
		if (event.key === key) account.link = readLink();
		if (event.key === STORAGE_KEY && event.newValue) {
			if (isSafe()) {
				const incoming = parseBackup(event.newValue);
				lastRead = event.newValue;
				onReceive(incoming);
			} else account.error = 'Another tab updated your data. Reload before making more changes.';
		}
	};
	try {
		lastRead = local();
		account.link = readLink();
		if (account.link || isAccountPage) void sync();
	} catch {
		account.error = 'Device storage is unavailable. Sync paused.';
	}
	window.addEventListener('online', check);
	window.addEventListener('focus', check);
	window.addEventListener('storage', changed);
	const poll = setInterval(check, 60000);
	return () => {
		receive = undefined;
		canApply = () => false;
		clearInterval(poll);
		window.removeEventListener('online', check);
		window.removeEventListener('focus', check);
		window.removeEventListener('storage', changed);
	};
};
