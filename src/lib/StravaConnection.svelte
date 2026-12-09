<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { replaceState } from '$app/navigation';
	import { Button } from 'sveltewind/components';
	import { isImportedActivity, type ImportedActivity, type TrainingData } from './training.js';
	import { mergeActivities } from './strava.js';

	let { data, onSync }: { data: TrainingData; onSync: (next: TrainingData) => void } = $props();
	let isConfigured = $state(false);
	let isConnected = $state(false);
	let isSyncing = $state(false);
	let isDisconnecting = $state(false);
	let status = $state('Checking connection…');
	let syncError = $state('');
	let lastAttempt = 0;

	const sync = async () => {
		if (isSyncing || !isConnected || !navigator.onLine) return;
		isSyncing = true;
		syncError = '';
		lastAttempt = Date.now();
		try {
			const response = await fetch(resolve('/api/strava/activities'), { method: 'POST' });
			const result = (await response.json()) as {
				activities?: ImportedActivity[];
				athleteId?: number;
				syncedAt?: string;
				error?: string;
			};
			if (!response.ok) {
				if (response.status === 401) {
					isConnected = false;
					onSync({ ...data, activities: [], lastSync: undefined, stravaAthleteId: undefined });
				}
				throw new Error(result.error ?? 'Strava sync failed.');
			}
			if (
				!Array.isArray(result.activities) ||
				!result.activities.every(isImportedActivity) ||
				!Number.isSafeInteger(result.athleteId) ||
				!result.syncedAt ||
				!Number.isFinite(Date.parse(result.syncedAt))
			)
				throw new Error('Invalid sync response; existing data was preserved.');
			onSync({
				...data,
				activities: mergeActivities(result.activities),
				lastSync: result.syncedAt,
				stravaAthleteId: result.athleteId
			});
			status = `${result.activities.length} activities synced from the last 180 days`;
		} catch (error) {
			syncError =
				error instanceof Error ? error.message : 'Sync unavailable. Existing logs are unchanged.';
		} finally {
			isSyncing = false;
		}
	};
	const checkConnection = async () => {
		if (!navigator.onLine) {
			status = 'Offline · showing saved activities';
			return;
		}
		try {
			const response = await fetch(resolve('/api/strava/status'), { cache: 'no-store' });
			if (!response.ok) throw new Error();
			const result = (await response.json()) as {
				isConfigured?: boolean;
				isConnected?: boolean;
				athleteId?: number;
			};
			isConfigured = result.isConfigured === true;
			isConnected = result.isConnected === true;
			if (isConnected && data.stravaAthleteId && data.stravaAthleteId !== result.athleteId)
				onSync({ ...data, activities: [], lastSync: undefined, stravaAthleteId: undefined });
			status = isConnected
				? 'Connected to Strava'
				: isConfigured
					? 'Ready to connect'
					: 'Strava sync is not enabled on this deployment';
			if (
				isConnected &&
				Date.now() - lastAttempt > 15 * 60000 &&
				(!data.lastSync || Date.now() - Date.parse(data.lastSync) > 15 * 60000)
			)
				await sync();
		} catch {
			status = 'Connection check unavailable · local logging still works';
		}
	};
	const disconnect = async () => {
		if (
			!window.confirm(
				'Disconnect Strava and remove its imported activities from this device? Manual logs and your plan will be kept.'
			)
		)
			return;
		isDisconnecting = true;
		try {
			const response = await fetch(resolve('/api/strava/disconnect'), { method: 'POST' });
			if (!response.ok)
				throw new Error(
					'Could not disconnect. Try again, or revoke access in Strava Settings → My Apps.'
				);
			onSync({ ...data, activities: [], lastSync: undefined, stravaAthleteId: undefined });
			isConnected = false;
			status = 'Disconnected · imported activities removed';
			syncError = '';
		} catch (error) {
			syncError = error instanceof Error ? error.message : 'Could not disconnect.';
		} finally {
			isDisconnecting = false;
		}
	};
	onMount(() => {
		const params = new SvelteURLSearchParams(location.search);
		if (params.get('strava') === 'authorization-failed')
			syncError = 'Authorization was not completed. Connect again and allow activity access.';
		if (params.has('strava')) void replaceState(resolve('/'), {});
		void checkConnection();
		const checkVisible = () => {
			if (document.visibilityState === 'visible') void checkConnection();
		};
		const checkOnline = () => {
			void checkConnection();
		};
		document.addEventListener('visibilitychange', checkVisible);
		window.addEventListener('online', checkOnline);
		return () => {
			document.removeEventListener('visibilitychange', checkVisible);
			window.removeEventListener('online', checkOnline);
		};
	});
</script>

<section class="strava-panel" aria-labelledby="strava-title">
	<div class="section-heading">
		<div>
			<span class="small-label">Record once. Train here.</span>
			<h2 id="strava-title">COROS → Strava → Ultra Coach</h2>
		</div>
		<span class="small-label">{status}</span>
	</div>
	<p>
		Keep recording on your watch. Connect the Strava account that COROS already syncs to. Runs,
		trail runs, hikes, and weight-training activities are imported when you open or return to the
		app online, at most every 15 minutes. You can also sync now.
	</p>
	<p class="form-hint">
		Recorded distance, gain, and moving time come from Strava. Workout intent, RPE, and kettlebell
		sets are not inferred. On days with imported endurance activity, totals use Strava instead of
		manual distance to avoid double counting; manual notes are kept.
	</p>
	<div class="sync-actions">
		{#if isConnected}<Button
				type="button"
				class="button-primary"
				disabled={isSyncing || isDisconnecting}
				onclick={() => {
					void sync();
				}}
			>
				{isSyncing ? 'Syncing…' : 'Sync now'}
			</Button><Button
				type="button"
				class="text-button"
				disabled={isSyncing || isDisconnecting}
				onclick={() => {
					void disconnect();
				}}
			>
				{isDisconnecting ? 'Disconnecting…' : 'Disconnect & remove imported data'}
			</Button>{:else if isConfigured}<a
				class="button-secondary"
				href={resolve('/api/strava/connect')}
				data-sveltekit-reload
			>
				Connect with Strava
			</a>{/if}
		{#if data.lastSync}<span class="small-label">
				Last sync: {new Date(data.lastSync).toLocaleString()}
			</span>{/if}
	</div>
	{#if syncError}<p class="error" role="alert">{syncError}</p>{/if}
	{#if !isConfigured}<details>
			<summary>Enable activity sync</summary>
			<p>
				The app owner must configure a Strava API application and server secrets using the README.
				No watch password or API secret belongs in this page.
			</p>
		</details>{/if}
	<p class="form-hint">
		This is sync-on-open, not background push while the app is closed. Saved activities remain
		available offline. <a href="https://www.strava.com/" target="_blank" rel="noreferrer">
			Powered by Strava
		</a>
	</p>
</section>
