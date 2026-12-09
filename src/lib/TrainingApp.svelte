<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { Button, Input, Textarea } from 'sveltewind/components';
	import StravaConnection from './StravaConnection.svelte';
	import TrainingEvidence from './TrainingEvidence.svelte';
	import PlanRecommendation from './PlanRecommendation.svelte';
	import ImportedActivities from './ImportedActivities.svelte';
	import {
		ArrowDownToLine,
		ArrowUpFromLine,
		CalendarDays,
		Check,
		ChevronLeft,
		ChevronRight,
		Dumbbell,
		Flag,
		Map,
		Mountain,
		Settings2,
		WifiOff,
		X
	} from '@lucide/svelte';
	import {
		addDays,
		buildPlan,
		dateKey,
		daysBetween,
		defaultProfile,
		formatDate,
		mondayOf,
		parseBackup,
		profileError,
		STORAGE_KEY,
		strengthWorkouts,
		recordedTotals,
		sessionActivities,
		activityBaseline,
		resolvePlanProfile,
		type Entry,
		type Profile,
		type Session,
		type TrainingData
	} from '#lib/training.js';

	type InstallPrompt = Event & {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	};
	type View = 'week' | 'season' | 'strength' | 'journal';
	let view = $state<View>('week');
	let data = $state<TrainingData>({
		version: 1,
		profile: defaultProfile('2026-12-09'),
		entries: {}
	});
	let draft = $state<Profile>({ ...defaultProfile('2026-12-09') });
	let today = $state('2026-12-09');
	let selectedWeek = $state(0);
	let isSetupOpen = $state(false);
	let isLoaded = $state(false);
	let isOnline = $state(true);
	let isOfflineReady = $state(false);
	let isInstalled = $state(false);
	let isUpdateReady = $state(false);
	let storageIssue = $state('');
	let message = $state('');
	let setupError = $state('');
	let unreadableData = $state('');
	let installPrompt = $state<InstallPrompt | null>(null);
	let workerRegistration: ServiceWorkerRegistration | undefined;
	let logDialog: HTMLDialogElement;
	let activeSession = $state<Session | null>(null);
	let isImportedLog = $state(false);
	let actualMiles = $state(0);
	let actualGain = $state(0);
	let actualMinutes = $state(0);
	let actualRpe = $state(3);
	let notes = $state('');
	let logError = $state('');
	let fileInput: HTMLInputElement;

	const weeks = $derived(buildPlan(data.profile));
	const week = $derived(weeks[Math.min(selectedWeek, weeks.length - 1)]);
	const daysToRace = $derived(daysBetween(today, data.profile.raceDate));
	const importedBaseline = $derived(activityBaseline(data.activities ?? [], today));
	const weekEntries = $derived(
		week
			? Object.values(data.entries).filter(
					(entry) =>
						entry.date >= week.start &&
						entry.date <= addDays(week.start, 6) &&
						entry.status === 'done'
				)
			: []
	);
	const weekActivities = $derived(
		(data.activities ?? []).filter(
			(activity) => week && activity.date >= week.start && activity.date <= addDays(week.start, 6)
		)
	);
	const totals = $derived(recordedTotals(weekEntries, weekActivities));
	const actualWeekMiles = $derived(totals.miles);
	const actualWeekGain = $derived(totals.gain);
	const completedStrength = $derived(
		new Set([
			...weekEntries
				.filter((entry) => entry.kind === 'strength' && !entry.isImportedNote)
				.map((entry) => entry.date),
			...weekActivities
				.filter((activity) => activity.kind === 'strength')
				.map((activity) => activity.date)
		]).size
	);
	const journal = $derived(
		Object.entries(data.entries).sort(([, a], [, b]) => b.date.localeCompare(a.date))
	);
	const peakMiles = $derived(Math.max(0, ...weeks.map((item) => item.miles)));
	const peakGain = $derived(Math.max(0, ...weeks.map((item) => item.gain)));
	const doneSessions = $derived(
		week?.sessions.filter(
			(session) =>
				session.kind !== 'rest' &&
				((data.entries[session.id]?.status === 'done' &&
					!data.entries[session.id]?.isImportedNote) ||
					sessionActivities(session, data.activities ?? []).length > 0)
		).length ?? 0
	);
	const totalSessions = $derived(
		week?.sessions.filter((session) => session.kind !== 'rest').length ?? 0
	);
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
	const currentWeekIndex = (profile: Profile) =>
		Math.max(
			0,
			Math.min(
				buildPlan(profile).length - 1,
				Math.floor(daysBetween(mondayOf(profile.startDate), today) / 7)
			)
		);
	const persist = (next: TrainingData) => {
		data = next;
		try {
			if (unreadableData) throw new Error('Recovery required.');
			localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
			storageIssue = '';
		} catch {
			storageIssue =
				'Changes are only in memory. Device storage is unavailable or needs recovery. Export a backup before closing.';
		}
	};

	onMount(() => {
		today = dateKey(new Date());
		data = { version: 1, profile: defaultProfile(today), entries: {} };
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				try {
					data = parseBackup(raw);
				} catch {
					unreadableData = raw;
					storageIssue =
						'Stored data could not be read. It has not been overwritten. Download it in Device & backup before clearing it.';
				}
			}
		} catch {
			storageIssue = 'Device storage is unavailable. Export a backup before closing.';
		}
		draft = { ...data.profile };
		selectedWeek = currentWeekIndex(data.profile);
		isLoaded = true;
		const updateOnline = () => {
			isOnline = navigator.onLine;
		};
		updateOnline();
		window.addEventListener('online', updateOnline);
		window.addEventListener('offline', updateOnline);
		const captureInstall = (event: Event) => {
			event.preventDefault();
			installPrompt = event as InstallPrompt;
		};
		const installed = () => {
			isInstalled = true;
			installPrompt = null;
		};
		window.addEventListener('beforeinstallprompt', captureInstall);
		window.addEventListener('appinstalled', installed);
		isInstalled = window.matchMedia('(display-mode: standalone)').matches;
		let isUnmounted = false;
		let observedWorker: ServiceWorker | null = null;
		const checkUpdate = () => {
			if (workerRegistration?.waiting) isUpdateReady = true;
		};
		const observeUpdate = () => {
			observedWorker = workerRegistration?.installing ?? null;
			observedWorker?.addEventListener('statechange', checkUpdate);
		};
		if ('serviceWorker' in navigator) {
			void navigator.serviceWorker.ready.then((registration) => {
				if (isUnmounted) return;
				workerRegistration = registration;
				isOfflineReady = true;
				checkUpdate();
				registration.addEventListener('updatefound', observeUpdate);
			});
		}
		return () => {
			isUnmounted = true;
			window.removeEventListener('online', updateOnline);
			window.removeEventListener('offline', updateOnline);
			window.removeEventListener('beforeinstallprompt', captureInstall);
			window.removeEventListener('appinstalled', installed);
			workerRegistration?.removeEventListener('updatefound', observeUpdate);
			observedWorker?.removeEventListener('statechange', checkUpdate);
		};
	});

	const saveProfile = (event: SubmitEvent) => {
		event.preventDefault();
		const resolved = resolvePlanProfile(draft);
		setupError = profileError(resolved);
		if (setupError) return;
		persist({ ...data, profile: { ...resolved, isConfirmed: true } });
		selectedWeek = currentWeekIndex(resolved);
		isSetupOpen = false;
		message = 'Plan updated. Existing workout logs are preserved.';
	};
	const openSetup = () => {
		draft = { ...data.profile };
		setupError = '';
		isSetupOpen = !isSetupOpen;
	};
	const openLog = (session: Session) => {
		activeSession = session;
		const entry = data.entries[session.id];
		const imported = sessionActivities(session, data.activities ?? []);
		isImportedLog = imported.length > 0 || entry?.isImportedNote === true;
		actualMiles = imported.length
			? imported.reduce((sum, activity) => sum + activity.miles, 0)
			: (entry?.miles ?? 0);
		actualGain = imported.length
			? imported.reduce((sum, activity) => sum + activity.gain, 0)
			: (entry?.gain ?? 0);
		actualMinutes = imported.length
			? imported.reduce((sum, activity) => sum + activity.minutes, 0)
			: (entry?.minutes ?? 0);
		actualRpe = entry?.rpe ?? 3;
		notes = entry?.notes ?? '';
		logError = '';
		logDialog.showModal();
	};
	const saveLog = (status: Entry['status']) => {
		if (!activeSession) return;
		if (
			![actualMiles, actualGain, actualMinutes, actualRpe].every(Number.isFinite) ||
			actualMiles < 0 ||
			actualMiles > 200 ||
			actualGain < 0 ||
			actualGain > 100000 ||
			actualMinutes < 0 ||
			actualMinutes > 10000 ||
			actualRpe < 1 ||
			actualRpe > 10
		) {
			logError = 'Enter valid non-negative totals and an effort from 1–10.';
			return;
		}
		if (status === 'done' && !isImportedLog && actualMinutes <= 0) {
			logError = 'Add the actual time spent on this workout.';
			return;
		}
		const isDistanceSession = activeSession.kind === 'run' || activeSession.kind === 'race';
		const entry: Entry = {
			...(isImportedLog ? { isImportedNote: true } : {}),
			date: activeSession.date,
			title: activeSession.title,
			kind: activeSession.kind,
			status,
			miles: status === 'done' && isDistanceSession && !isImportedLog ? actualMiles : 0,
			gain: status === 'done' && isDistanceSession && !isImportedLog ? actualGain : 0,
			minutes: status === 'done' && !isImportedLog ? actualMinutes : 0,
			rpe: actualRpe,
			notes
		};
		persist({ ...data, entries: { ...data.entries, [activeSession.id]: entry } });
		logDialog.close();
		message =
			status === 'done'
				? 'Workout logged on this device.'
				: 'Workout marked skipped. No catch-up mileage added.';
	};
	const removeLog = (id: string) => {
		const entries = { ...data.entries };
		delete entries[id];
		persist({ ...data, entries });
		message = 'Log removed.';
	};
	const download = (content: string, filename: string) => {
		const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = filename;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};
	const importBackup = async (event: Event) => {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		try {
			if (file.size > 5_000_000) throw new Error('Choose a backup smaller than 5 MB.');
			const next = parseBackup(await file.text());
			if (
				!window.confirm(
					`Replace this device’s plan and logs with ${Object.keys(next.entries).length} entries from this backup?`
				)
			)
				return;
			unreadableData = '';
			persist(next);
			draft = { ...next.profile };
			selectedWeek = currentWeekIndex(next.profile);
			message = 'Backup imported.';
		} catch (error) {
			message = error instanceof Error ? error.message : 'Could not import this file.';
		} finally {
			input.value = '';
		}
	};
	const install = async () => {
		if (!installPrompt) return;
		try {
			await installPrompt.prompt();
			await installPrompt.userChoice;
			installPrompt = null;
		} catch {
			message = 'Use your browser’s install menu, or Share → Add to Home Screen on iPhone.';
		}
	};
	const applyUpdate = () => {
		if (!workerRegistration?.waiting) return;
		navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
			once: true
		});
		workerRegistration.waiting.postMessage('SKIP_WAITING');
	};
</script>

<svelte:head>
	<title>Ultra Coach · {data.profile.raceName}</title>
	<meta
		name="description"
		content="A local-first trail training planner with configurable race goals, Strava activity sync, kettlebell strength, and an offline journal."
	/>
</svelte:head>

<a class="skip-link" href="#main">Skip to training</a>
<div class="app-shell">
	<aside class="sidebar">
		<a class="wordmark" href={resolve('/')} aria-label="Ultra Coach home">
			<Mountain size={24} strokeWidth={1.5} /><span>
				Ultra Coach<span class="wordmark-sub">The work behind your next start line</span>
			</span>
		</a>
		<nav aria-label="Training views">
			{#each [{ id: 'week', label: 'This week', icon: CalendarDays }, { id: 'season', label: 'The full build', icon: Map }, { id: 'strength', label: 'Kettlebell strength', icon: Dumbbell }, { id: 'journal', label: 'Training journal', icon: Flag }] as item (item.id)}
				<Button
					type="button"
					class={`nav-button ${view === item.id ? 'is-active' : ''}`}
					aria-current={view === item.id ? 'page' : undefined}
					onclick={() => {
						view = item.id as View;
					}}
				>
					<item.icon size={18} strokeWidth={1.5} />{item.label}
				</Button>
			{/each}
		</nav>
		<div class="sidebar-race">
			<span class="small-label">The objective</span><span class="race-number">
				{number(data.profile.raceMiles)}<span>mi</span>
			</span><span>{number(data.profile.raceGain)} ft of climbing</span><strong>
				{formatDate(data.profile.raceDate, { month: 'long', day: 'numeric', year: 'numeric' })}
			</strong>
			<div class="race-rule"></div>
			<span class="muted">
				{daysToRace > 0
					? `${daysToRace} days to the start line`
					: daysToRace === 0
						? 'Race day. Trust the work.'
						: 'Beyond the finish line'}
			</span>
		</div>
		<div class="sidebar-bottom">
			<Button type="button" class="nav-button" onclick={openSetup} aria-expanded={isSetupOpen}>
				<Settings2 size={18} strokeWidth={1.5} />Plan settings
			</Button><span class="device-note">
				Your plan. Your device.<br />Optional Strava activity sync.
			</span>
		</div>
	</aside>
	<div class="workspace">
		<header class="topbar">
			<span>
				Training / {view === 'week'
					? 'Weekly plan'
					: view === 'season'
						? 'Season overview'
						: view === 'strength'
							? 'Strength library'
							: 'Journal'}
			</span><span class="connection">
				{#if !isOnline}<WifiOff size={16} /> Offline{#if isOfflineReady}
						· ready{/if}{:else}<span class="status-dot"></span>{isOfflineReady
						? 'Available offline'
						: 'On this device'}{/if}
			</span>
		</header>
		<main id="main" class="main-content">
			{#if storageIssue}<div class="notice warning" role="alert">{storageIssue}</div>{/if}
			{#if isUpdateReady}<div class="notice">
					A new version is ready. Your local logs will be kept.<Button
						type="button"
						class="text-button"
						onclick={applyUpdate}
					>
						Update app
					</Button>
				</div>{/if}
			{#if message}<div class="notice" role="status">
					<span>{message}</span><Button
						type="button"
						class="icon-button"
						aria-label="Dismiss message"
						onclick={() => {
							message = '';
						}}
					>
						<X size={16} />
					</Button>
				</div>{/if}
			{#if !data.profile.isConfirmed}<div class="provisional">
					<span>
						<strong>A starting point, not a fitness assessment</strong>April 23, 2027 is assumed.
						Sample inputs: 25 mi/week, 1,500 ft gain, 10-mile long run, 16 peak running hours, and
						15 min/mi trail pace. Confirm these before using the suggestions.
					</span><Button type="button" class="button-primary" onclick={openSetup}>
						Set my baseline <ChevronRight size={16} />
					</Button>
				</div>{/if}
			{#if isSetupOpen}
				<section class="settings-panel" aria-labelledby="settings-title">
					<div class="section-heading">
						<div>
							<span class="small-label">Make the plan yours</span>
							<h2 id="settings-title">Race & training baseline</h2>
						</div>
						<Button
							type="button"
							class="icon-button"
							aria-label="Close plan settings"
							onclick={() => {
								isSetupOpen = false;
							}}
						>
							<X size={18} />
						</Button>
					</div>
					<p>
						Use your consistent average from the last 4–6 weeks. Choose your race and running and
						strength frequency. Suggested mode calculates peak targets for you from the goal,
						baseline, time budget, and published-plan references. Seven strength days means two main
						weighted days plus five light support days. Taper and race preparation reduce frequency.
					</p>
					<form onsubmit={saveProfile} class="profile-form">
						{#if data.activities?.length}<div class="form-wide notice">
								<span>
									Last six complete weeks ({formatDate(importedBaseline.start)}–{formatDate(
										importedBaseline.end
									)}): {importedBaseline.weeklyMiles} mi/week, {number(importedBaseline.weeklyGain)} ft/week
									from runs and hikes. Missing days count as zero. Longest run in the last 30 days: {importedBaseline.longestRun}
									mi. Check that your synced history is complete.
								</span><Button
									type="button"
									class="button-secondary"
									onclick={() => {
										draft.weeklyMiles = importedBaseline.weeklyMiles;
										draft.weeklyGain = importedBaseline.weeklyGain;
										draft.longestRun = importedBaseline.longestRun;
										draft.peakMiles = Math.max(draft.peakMiles, draft.weeklyMiles);
										draft.peakGain = Math.max(draft.peakGain, draft.weeklyGain);
									}}
								>
									Use recent training
								</Button>
							</div>{/if}
						<label class="form-wide">
							Goal / race name<Input
								type="text"
								maxlength={100}
								bind:value={draft.raceName}
								required
							/>
						</label>
						<label>
							Race distance · mi<Input
								type="number"
								min="3"
								max="200"
								step="0.1"
								bind:value={draft.raceMiles}
								required
							/>
						</label>
						<label>
							Race elevation gain · ft<Input
								type="number"
								min="0"
								max="100000"
								step="1"
								bind:value={draft.raceGain}
								required
							/>
						</label>
						<label>
							Running days / week<select bind:value={draft.runDays}>
								<option value={4}>4 · Tue, Thu, Sat, Sun</option><option value={5}>
									5 · Tue–Thu, Sat, Sun
								</option><option value={6}>6 · Tue–Sun</option><option value={7}>
									7 · every day
								</option>
							</select>
						</label>
						<label>
							Strength days / week<select bind:value={draft.strengthDays}>
								{#each [0, 1, 2, 3, 4, 5, 6, 7] as count (count)}<option value={count}>
										{count}{count > 2
											? ` · 2 main + ${count - 2} light support`
											: count === 2
												? ' · recommended main sessions'
												: ''}
									</option>{/each}
							</select>
						</label>
						<label>
							Goal focus<select bind:value={draft.goalFocus}>
								<option value="finish">Finish-focused build</option><option value="strong">
									Stronger performance build
								</option>
							</select>
						</label>
						<label>
							Plan targets<select bind:value={draft.targetMode}>
								<option value="suggested">Suggest targets for me</option><option value="manual">
									Set my own peak targets
								</option>
							</select>
						</label>
						<label>
							Peak run / hike hours available<Input
								type="number"
								min="1"
								max="60"
								step="0.5"
								bind:value={draft.peakRunHours}
								required
							/>
						</label>
						<label>
							Typical trail pace · min/mi<Input
								type="number"
								min="5"
								max="40"
								step="0.5"
								bind:value={draft.trailPace}
								required
							/>
						</label>
						<label>
							Plan start<Input type="date" bind:value={draft.startDate} required />
						</label><label>
							Race date<Input type="date" bind:value={draft.raceDate} required />
						</label><label>
							Current weekly miles<Input
								type="number"
								min="5"
								max="100"
								step="1"
								bind:value={draft.weeklyMiles}
								required
							/>
						</label><label>
							Current weekly gain · ft<Input
								type="number"
								min="0"
								max="30000"
								step="50"
								bind:value={draft.weeklyGain}
								required
							/>
						</label><label>
							Recent longest run · mi<Input
								type="number"
								min="1"
								max="40"
								bind:value={draft.longestRun}
								required
							/>
						</label>{#if draft.targetMode === 'manual'}<label>
								Desired peak · mi/week<Input
									type="number"
									min="5"
									max="100"
									bind:value={draft.peakMiles}
									required
								/>
							</label>
							<label>
								Peak weekly gain · ft<Input
									type="number"
									min="0"
									max="50000"
									step="50"
									bind:value={draft.peakGain}
									required
								/>
							</label>{/if}
						<div class="form-wide"><PlanRecommendation profile={draft} /></div>
						<label>
							Build progression · %<Input
								type="number"
								min="0"
								max="8"
								step="0.5"
								bind:value={draft.growthPercent}
								required
							/>
						</label>
						<label class="form-wide">
							Available kettlebells<Input
								type="text"
								maxlength={120}
								bind:value={draft.kettlebells}
								placeholder="e.g. 12 kg, 16 kg, 24 kg"
							/>
						</label>
						<p class="form-wide form-hint">
							Peak is a ceiling, not a promise. Build progression is a configurable heuristic, not a
							scientifically validated safety threshold. Every fourth week backs off. Elevation
							grows separately. Keep a week steady or lower the baseline if recovery is poor; the
							app never increases targets from your completion rate.
						</p>
						{#if setupError}<p class="form-wide error" role="alert">{setupError}</p>{/if}
						<div class="form-wide">
							<Button type="submit" class="button-primary">Save baseline & rebuild</Button>
						</div>
					</form>
				</section>
			{/if}
			{#if !isLoaded}<p class="loading" role="status">Opening your training journal…</p>
			{:else if week}
				<div class="page-heading">
					<div>
						<span class="eyebrow">
							{number(data.profile.raceMiles)} miles · {number(data.profile.raceGain)} ft · {formatDate(
								data.profile.raceDate
							)}
						</span>
						<h1>
							{view === 'week'
								? 'The work this week'
								: view === 'season'
									? `The road to ${number(data.profile.raceMiles)} miles`
									: view === 'strength'
										? 'Strong up. Steady down.'
										: 'Every mile has a story'}
						</h1>
						<p>
							{view === 'week'
								? 'Build the engine. Strengthen the chassis. Leave room to recover.'
								: view === 'season'
									? `${weeks.length} weeks of endurance, strength, and deliberate recovery.`
									: view === 'strength'
										? 'Main weighted sessions, supported by short, light practice on additional days.'
										: 'Actual work, honest effort, and the things you learned.'}
						</p>
					</div>
					<div class="heading-meta">
						{data.profile.isConfirmed
							? 'Your training block'
							: 'Provisional training block'}<strong>
							{formatDate(data.profile.startDate)} — {formatDate(data.profile.raceDate)}
						</strong>
					</div>
				</div>
				{#if view === 'week'}
					<div class="week-toolbar">
						<div class="week-selector">
							<Button
								type="button"
								class="icon-button"
								aria-label="Previous week"
								disabled={selectedWeek === 0}
								onclick={() => {
									selectedWeek--;
								}}
							>
								<ChevronLeft size={18} />
							</Button>
							<div>
								<h2>
									Week {String(selectedWeek + 1).padStart(2, '0')} <span>/ {weeks.length}</span>
								</h2>
								<span>{formatDate(week.start)} – {formatDate(addDays(week.start, 6))}</span>
							</div>
							<Button
								type="button"
								class="icon-button"
								aria-label="Next week"
								disabled={selectedWeek >= weeks.length - 1}
								onclick={() => {
									selectedWeek++;
								}}
							>
								<ChevronRight size={18} />
							</Button>
						</div>
						<div class="week-phase">
							<span class="phase-line"></span>{week.phase}<Button
								type="button"
								class="text-button"
								onclick={() => {
									selectedWeek = currentWeekIndex(data.profile);
								}}
							>
								Current week
							</Button>
						</div>
					</div>
					<div class="weekly-stats">
						<div>
							<span>Running distance</span><strong>
								{number(week.miles)}<small>mi</small>
							</strong><span>{number(actualWeekMiles)} mi logged</span>
						</div>
						<div>
							<span>Elevation gain</span><strong>{number(week.gain)}<small>ft</small></strong><span>
								{number(actualWeekGain)} ft logged
							</span>
						</div>
						<div>
							<span>Strength sessions</span><strong>
								{week.sessions.filter((session) => session.kind === 'strength').length}<small>
									sessions
								</small>
							</strong><span>{completedStrength} completed</span>
						</div>
						<div>
							<span>Workouts recorded</span><strong>
								{doneSessions}<small>/ {totalSessions}</small>
							</strong><progress
								value={doneSessions}
								max={Math.max(1, totalSessions)}
								aria-label="Weekly workouts completed"
							></progress>
						</div>
					</div>
				{/if}
				{#if view === 'week' || view === 'season'}
					<section class="build-chart" aria-labelledby="chart-title">
						<div class="section-heading">
							<div>
								<span class="small-label">The bigger picture</span>
								<h2 id="chart-title">Mileage across the build</h2>
							</div>
							<span class="chart-key"><span></span>Weekly running target</span>
						</div>
						<div class="chart-layout">
							<div class="chart-axis">
								<span>{peakMiles} mi</span><span>{Math.round(peakMiles / 2)}</span><span>0</span>
							</div>
							<div class="bars" style={`--week-count: ${weeks.length}`}>
								{#each weeks as item (item.index)}<button
										type="button"
										class={`chart-bar ${item.index === selectedWeek ? 'is-selected' : ''} ${item.phase === 'Recovery' ? 'is-recovery' : ''}`}
										aria-label={`Week ${item.index + 1}: ${item.miles} miles, ${item.phase}`}
										aria-pressed={item.index === selectedWeek}
										onclick={() => {
											selectedWeek = item.index;
										}}
									>
										<span
											style={`height: ${Math.max(3, (item.miles / Math.max(1, peakMiles)) * 100)}%`}
										></span><small>
											{item.index === 0 ||
											(item.index + 1) % 4 === 0 ||
											item.index === weeks.length - 1
												? item.index + 1
												: ''}
										</small>
									</button>{/each}
							</div>
						</div>
						<div class="chart-caption">
							<span>
								Week {selectedWeek + 1} · {week.phase} · {week.miles} mi · {number(week.gain)} ft
							</span><span>Race mileage excluded · select a week to explore</span>
						</div>
					</section>
				{/if}
				{#if view === 'week'}
					<div class="training-grid">
						<section aria-labelledby="schedule-title">
							<div class="section-heading schedule-heading">
								<h2 id="schedule-title">Seven days. A little stronger.</h2>
								<span>
									{week.sessions.filter((session) => session.kind === 'run').length} runs · {week.sessions.filter(
										(session) => session.kind === 'strength'
									).length} lifts
								</span>
							</div>
							<div class="schedule">
								{#each Array.from(new Set(week.sessions.map((session) => session.date))) as date (date)}
									<div class={`day-row ${date === today ? 'is-today' : ''}`}>
										<div class="day-date">
											<span>{formatDate(date, { weekday: 'short' })}</span><strong>
												{formatDate(date, { day: 'numeric' })}
											</strong>{#if date === today}<small>Today</small>{/if}
										</div>
										<div class="day-sessions">
											{#each week.sessions.filter((session) => session.date === date) as session (session.id)}<div
													class={`session ${session.kind === 'rest' ? 'rest-session' : ''}`}
												>
													<div class="session-main">
														<div class="session-title">
															<span class={`session-mark ${session.kind}`}></span>
															<h3>{session.title}</h3>
														</div>
														<p>{session.detail}</p>
														{#if sessionActivities(session, data.activities ?? []).length}<p
																class="imported-label"
															>
																Strava activity recorded · {number(
																	sessionActivities(session, data.activities ?? []).reduce(
																		(sum, activity) => sum + activity.miles,
																		0
																	)
																)} mi · {sessionActivities(session, data.activities ?? []).reduce(
																	(sum, activity) => sum + activity.minutes,
																	0
																)} min. Session intent not verified.
															</p>{/if}
													</div>
													<div class="session-action">
														{#if session.kind === 'run' || session.kind === 'race'}<strong>
																{session.miles} mi
															</strong><span>
																{number(session.gain)} ft gain
															</span>{:else if session.kind === 'strength'}<strong>
																{session.sets ?? week.strengthSets} sets
															</strong><button
																type="button"
																class="inline-link"
																onclick={() => {
																	view = 'strength';
																}}
															>
																View exercises
															</button>{:else}<span>
																Recovery is training
															</span>{/if}{#if session.kind !== 'rest'}<Button
																type="button"
																class={`log-button ${data.entries[session.id]?.status === 'done' ? 'is-done' : ''}`}
																onclick={() => openLog(session)}
															>
																{#if data.entries[session.id]?.isImportedNote}Edit notes{:else if data.entries[session.id]?.status === 'done'}<Check
																		size={14}
																	/> Logged{:else if data.entries[session.id]?.status === 'skipped'}Skipped
																	· edit{:else if sessionActivities(session, data.activities ?? []).length}Add
																	notes{:else}Log workout{/if}
															</Button>{/if}
													</div>
												</div>{/each}
										</div>
									</div>
								{/each}
							</div>
						</section>
						<aside class="training-notes">
							<section class="intent-note">
								<span class="small-label">This week’s intent</span>
								<h2>
									{week.phase === 'Recovery'
										? 'Make space for adaptation.'
										: week.phase === 'Taper' || week.phase === 'Race week'
											? 'Fresh legs are the goal.'
											: 'Consistency over heroics.'}
								</h2>
								<p>{week.focus}</p>
							</section>
							<section class="note-section">
								<Dumbbell size={20} strokeWidth={1.5} />
								<h3>Strength that travels</h3>
								<p>
									Climbing asks for force. Descending asks for control. Train both, with slow
									lowering and single-leg work.
								</p>
								<Button
									type="button"
									class="text-button"
									onclick={() => {
										view = 'strength';
									}}
								>
									Open kettlebell program <ChevronRight size={16} />
								</Button>
							</section>
							<section class="note-section">
								<h3>Keep the easy days easy</h3>
								<p>
									RPE 3–4 means full sentences. Hike the steep stuff. Mileage and gain are ceilings;
									choose time and recovery over forcing both.
								</p>
							</section>
							<section class="note-section">
								<h3>Listen, then adjust</h3>
								<p>
									If pain changes your stride, stop. Persistent pain or unusual fatigue calls for
									rest and a qualified clinician or coach. Never cram missed sessions into the next
									week.
								</p>
							</section>
						</aside>
					</div>
				{:else if view === 'season'}
					<PlanRecommendation profile={data.profile} />
					<div class="season-summary">
						<p><strong>{peakMiles} mi</strong> projected peak week</p>
						<p><strong>{number(peakGain)} ft</strong> projected peak gain</p>
						<p>
							<strong>{data.profile.raceMiles >= 50 ? 3 : 2} weeks</strong> taper including race week
						</p>
					</div>
					{#if peakMiles < data.profile.peakMiles}<p class="notice">
							The available build reaches {peakMiles} mi/week, below your requested {data.profile
								.peakMiles}. The schedule will not force a late mileage jump.
						</p>{/if}
					<p class="notice">
						Course climbing averages {number(data.profile.raceGain / data.profile.raceMiles)} ft/mi. Projected
						peak-week gain is {number(peakGain)} ft; targets do not establish race readiness. Review terrain,
						time on feet, fueling, and recovery alongside mileage.
					</p>
					<div class="table-scroll">
						<table class="season-table">
							<caption>
								Weekly targets · race distance is listed separately from training
							</caption><thead>
								<tr>
									<th>Week</th><th>Dates</th><th>Focus</th><th>Running</th><th>Gain</th><th>
										Strength
									</th><th></th>
								</tr>
							</thead><tbody>
								{#each weeks as item (item.index)}<tr
										class:is-selected={selectedWeek === item.index}
									>
										<td>{String(item.index + 1).padStart(2, '0')}</td><td>
											{formatDate(item.start)}
										</td><td>{item.phase}</td><td>
											{item.miles} mi{#if item.phase === 'Race week'}
												+ {number(data.profile.raceMiles)} race{/if}
										</td><td>{number(item.gain)} ft</td><td>
											{item.sessions.filter((session) => session.kind === 'strength').length} sessions
										</td><td>
											<Button
												type="button"
												class="text-button"
												aria-label={`Open week ${item.index + 1}`}
												onclick={() => {
													selectedWeek = item.index;
													view = 'week';
												}}
											>
												View <ChevronRight size={14} />
											</Button>
										</td>
									</tr>{/each}
							</tbody>
						</table>
					</div>
				{:else if view === 'strength'}
					<div class="strength-intro">
						<p>
							For main sessions A and B, warm up for 5–8 minutes with walking, bodyweight squats,
							and unloaded hinges. Use a weight that leaves <strong>
								2–3 clean reps in reserve
							</strong>. Rest 90–120 seconds between sets. Support sessions C–G are shorter and
							lighter, with at least four reps in reserve.
						</p>
						<div>
							<span class="small-label">Your equipment</span><strong>
								{data.profile.kettlebells}
							</strong><Button type="button" class="text-button" onclick={openSetup}>
								Edit weights
							</Button>
						</div>
					</div>
					<div class="strength-columns">
						{#each strengthWorkouts.filter((workout) => workout.id === 'A' || workout.id === 'B' || weeks.some( (item) => item.sessions.some((session) => session.workout === workout.id) )) as workout (workout.id)}<section
								class="workout-panel"
							>
								<div class="workout-heading">
									<span>{workout.id}</span>
									<div>
										<h2>{workout.name}</h2>
										<p>{workout.subtitle}</p>
									</div>
								</div>
								{#each workout.exercises as exercise, index (exercise.name)}<div class="exercise">
										<span class="exercise-index">{String(index + 1).padStart(2, '0')}</span>
										<div>
											<div class="exercise-heading">
												<h3>{exercise.name}</h3>
												<strong>{exercise.dose}</strong>
											</div>
											<p>{exercise.cue}</p>
										</div>
									</div>{/each}
							</section>{/each}
					</div>
					<section class="method-panel">
						<h2>Progress the load, protect the run</h2>
						<div class="method-grid">
							<div>
								<h3>Foundation & recovery</h3>
								<p>
									Start with 2 sets. Learn the patterns with a light bell or bodyweight. Recovery
									weeks use 2 lighter sets.
								</p>
							</div>
							<div>
								<h3>Build & race-specific</h3>
								<p>
									Main sessions use 3 sets in the build, then 2 during race-specific high mileage.
									Support days use 1–2 light sets. Add load or reps only when recovered and
									controlled; never increase both at once.
								</p>
							</div>
							<div>
								<h3>Taper</h3>
								<p>
									Three weeks out: 2 comfortable main sets. Final two weeks: no main weighted
									sessions. Selected support days drop to one light set and stop in the final two
									days of racing.
								</p>
							</div>
						</div>
						<p class="muted">
							Kettlebell weights are recorded for reference; the app does not prescribe a load in
							kilograms. Seven-day strength is an option, not a recommendation for seven hard
							workouts. Log your actual weight and reps in workout notes. Start step-downs
							unweighted and use a stable support.
						</p>
					</section>
				{:else}
					<ImportedActivities activities={data.activities ?? []} />
					{#if journal.length === 0 && !data.activities?.length}<section class="empty-journal">
							<Flag size={32} strokeWidth={1.5} />
							<h2>Your first entry starts with the work</h2>
							<p>
								Log a run or kettlebell session from your weekly plan. Actual mileage, gain, time,
								effort, and notes will live here.
							</p>
							<Button
								type="button"
								class="button-primary"
								onclick={() => {
									view = 'week';
								}}
							>
								Open this week
							</Button>
						</section>{:else}<div class="journal-list">
							{#each journal as [id, entry] (id)}<article class="journal-entry">
									<div class="journal-date">
										{formatDate(entry.date, {
											month: 'short',
											day: 'numeric',
											year: 'numeric'
										})}<span>
											{entry.status === 'skipped'
												? 'Skipped'
												: entry.isImportedNote
													? 'Personal notes · activity from Strava'
													: `${entry.minutes} min · RPE ${entry.rpe}`}
										</span>
									</div>
									<div>
										<h2>{entry.title}</h2>
										{#if !entry.isImportedNote && (entry.kind === 'run' || entry.kind === 'race')}<p
												class="journal-totals"
											>
												{number(entry.miles)} mi · {number(entry.gain)} ft gain
											</p>{/if}{#if entry.notes}<p class="journal-notes">{entry.notes}</p>{/if}
									</div>
									<div class="journal-actions">
										{#if weeks
											.flatMap((item) => item.sessions)
											.find((session) => session.id === id)}<Button
												type="button"
												class="text-button"
												onclick={() => {
													const session = weeks
														.flatMap((item) => item.sessions)
														.find((item) => item.id === id);
													if (session) openLog(session);
												}}
											>
												Edit
											</Button>{/if}<Button
											type="button"
											class="text-button"
											onclick={() => {
												if (window.confirm('Remove this workout log?')) removeLog(id);
											}}
										>
											Remove
										</Button>
									</div>
								</article>{/each}
						</div>{/if}
				{/if}
			{/if}
			{#if isLoaded}<StravaConnection {data} onSync={persist} />{/if}
			<section class="device-panel" aria-labelledby="device-title">
				<div>
					<h2 id="device-title">Device & backup</h2>
					<p>
						{isOfflineReady
							? 'App cached for offline use.'
							: 'Offline caching becomes available after opening a production build online.'} Logs stay
						in this browser. Clearing site data removes them. Export regularly, or import a backup on
						another device.
					</p>
					{#if !isInstalled && !installPrompt}<p class="install-hint">
							Install from your browser menu. On iPhone: Share → Add to Home Screen. Installation
							needs HTTPS or localhost.
						</p>{/if}
				</div>
				<div class="backup-actions">
					{#if installPrompt && !isInstalled}<Button
							type="button"
							class="button-primary"
							onclick={() => {
								void install();
							}}
						>
							Install app
						</Button>{/if}<Button
						type="button"
						class="button-secondary"
						onclick={() => download(JSON.stringify(data, null, 2), `ultra-coach-${today}.json`)}
					>
						<ArrowDownToLine size={16} />Export backup
					</Button><Button type="button" class="button-secondary" onclick={() => fileInput.click()}>
						<ArrowUpFromLine size={16} />Import backup
					</Button><input
						class="visually-hidden"
						type="file"
						accept="application/json,.json"
						bind:this={fileInput}
						onchange={(event) => {
							void importBackup(event);
						}}
						aria-label="Import training backup"
					/>{#if unreadableData}<Button
							type="button"
							class="button-secondary"
							onclick={() => download(unreadableData, 'ultra-coach-recovery.json')}
						>
							Download unreadable data
						</Button><Button
							type="button"
							class="text-button"
							onclick={() => {
								if (
									window.confirm(
										'Have you downloaded a recovery copy? Clear the unreadable data and save the current plan?'
									)
								) {
									unreadableData = '';
									persist(data);
								}
							}}
						>
							Clear unreadable data
						</Button>{/if}
				</div>
			</section>
			<footer class="app-footer">
				<span>Train with purpose. Arrive with something left.</span>
				<TrainingEvidence />
			</footer>
		</main>
	</div>
</div>
<dialog
	class="log-dialog"
	bind:this={logDialog}
	onclose={() => {
		activeSession = null;
	}}
	aria-labelledby="log-title"
>
	{#if activeSession}<div class="section-heading">
			<div>
				<span class="small-label">
					{formatDate(activeSession.date, { weekday: 'long', month: 'short', day: 'numeric' })}
				</span>
				<h2 id="log-title">{activeSession.title}</h2>
			</div>
			<Button
				type="button"
				class="icon-button"
				aria-label="Close workout log"
				onclick={() => logDialog.close()}
			>
				<X size={18} />
			</Button>
		</div>
		<p class="muted">
			{isImportedLog
				? 'Strava supplies the recorded totals. These optional notes do not duplicate the activity or verify its workout intent.'
				: 'Record what you actually did. Planned totals are not filled in for you.'}
		</p>
		<form
			onsubmit={(event) => {
				event.preventDefault();
				saveLog('done');
			}}
			class="log-form"
		>
			{#if !isImportedLog}{#if activeSession.kind === 'run' || activeSession.kind === 'race'}<label>
						Actual distance · mi<Input
							type="number"
							min="0"
							max="200"
							step="0.1"
							bind:value={actualMiles}
							required
						/>
					</label><label>
						Actual elevation gain · ft<Input
							type="number"
							min="0"
							max="100000"
							step="1"
							bind:value={actualGain}
							required
						/>
					</label>{/if}<label>
					Duration · minutes<Input
						type="number"
						min="1"
						max="10000"
						step="1"
						bind:value={actualMinutes}
						required
					/>
				</label>{/if}<label>
				Effort · RPE 1–10<Input
					type="number"
					min="1"
					max="10"
					step="1"
					bind:value={actualRpe}
					required
				/>
			</label><label class="form-wide">
				Notes<Textarea
					bind:value={notes}
					rows={4}
					maxlength={4000}
					placeholder={activeSession.kind === 'strength'
						? 'Bell weight, sets, reps, and how the legs felt…'
						: 'Trail, fueling, sleep, soreness, and what to change…'}
				/>
			</label>{#if logError}<p class="error form-wide" role="alert">{logError}</p>{/if}
			<div class="dialog-actions form-wide">
				<Button
					type="button"
					class="text-button"
					disabled={isImportedLog}
					onclick={() => saveLog('skipped')}
				>
					Mark skipped
				</Button><Button type="submit" class="button-primary">
					Save workout <Check size={16} />
				</Button>
			</div>
		</form>{/if}
</dialog>
