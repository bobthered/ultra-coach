<script lang="ts">
	import TrainingLoad from '#lib/components/TrainingLoad/TrainingLoad.svelte';
	import HeartRateSettings from '#lib/components/HeartRateSettings/HeartRateSettings.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import Title from '#lib/components/Title/Title.svelte';
	import Meta from '#lib/components/Meta/Meta.svelte';
	import { onMount, onDestroy } from 'svelte';
	import DayPlan from '#lib/components/DayPlan/DayPlan.svelte';
	import {
		activitySummary,
		sessionTrainingLoad,
		type TrainingLoadGoals,
		type HeartRateSettings as HeartRateProfile
	} from '#lib/training/training-load.js';
	import Dashboard from '#lib/components/Dashboard/Dashboard.svelte';
	import GuidedWorkout from '#lib/components/GuidedWorkout/GuidedWorkout.svelte';
	import WeekSession from '#lib/components/WeekSession/WeekSession.svelte';
	import StrengthPreview from '#lib/components/StrengthPreview/StrengthPreview.svelte';
	import StrengthSettings from '#lib/components/StrengthSettings/StrengthSettings.svelte';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import {
		rememberedSettings,
		configuredStrengthSession,
		type StrengthSettings as StrengthPreferences
	} from '#lib/training/strength-settings.js';
	import {
		createGuide,
		guideNotes,
		isGuideRecorded,
		pauseGuideWorkout,
		resumeGuideWorkout,
		refreshGuideRounds,
		recordGuidedWorkout,
		summarizeGuide,
		type GuidedDraft,
		type GuidedSummary
	} from '#lib/training/guided.js';
	import { pwa, applyPwaUpdate, checkPwaUpdate } from '#lib/state/pwa.svelte.js';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		A,
		Article,
		Aside,
		Br,
		Button,
		Caption,
		Dialog,
		Div,
		Footer,
		Form,
		H1,
		H2,
		H3,
		Header,
		Input,
		Label,
		Main,
		Nav,
		Option,
		P,
		Progress,
		Section,
		Small,
		Span,
		Strong,
		Table,
		Tbody,
		Td,
		Textarea,
		Th,
		Thead,
		Tr
	} from 'sveltewind/components';
	import TrainingEvidence from '#lib/components/TrainingEvidence/TrainingEvidence.svelte';
	import TreadmillGuide from '#lib/components/TreadmillGuide/TreadmillGuide.svelte';
	import BuildChart from '#lib/components/BuildChart/BuildChart.svelte';
	import ProgressChart from '#lib/components/ProgressChart/ProgressChart.svelte';
	import PlanRecommendation from '#lib/components/PlanRecommendation/PlanRecommendation.svelte';
	import {
		ArrowDownToLine,
		ArrowUpFromLine,
		CalendarDays,
		CalendarRange,
		House,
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
	} from 'sveltewind/icons';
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
		resolvePlanProfile,
		type Entry,
		type Profile,
		type Session,
		type TrainingData,
		treadmillGain
	} from '#lib/training/training.js';

	type InstallPrompt = Event & {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	};
	type View = 'dashboard' | 'day' | 'week' | 'season' | 'strength' | 'journal' | 'settings';
	let { view = 'dashboard' }: { view?: View } = $props();
	const pageTitle = $derived(
		{
			dashboard: 'Dashboard',
			day: 'Day',
			week: 'This week',
			season: 'The full build',
			strength: 'Kettlebell strength',
			journal: 'Training journal',
			settings: 'Plan settings'
		}[view] + ' · Ultra Coach'
	);
	const navigationItems = [
		{ id: 'dashboard', href: '/', label: 'Dashboard', appLabel: 'Home', icon: House },
		{ id: 'day', href: '/day', label: 'Day', appLabel: 'Day', icon: CalendarDays },
		{ id: 'week', href: '/week', label: 'This week', appLabel: 'Week', icon: CalendarRange },
		{ id: 'season', href: '/build', label: 'The full build', appLabel: 'Build', icon: Map },
		{
			id: 'strength',
			href: '/strength',
			label: 'Kettlebell strength',
			appLabel: 'Strength',
			icon: Dumbbell
		},
		{ id: 'journal', href: '/journal', label: 'Training journal', appLabel: 'Journal', icon: Flag }
	] as const;

	let data = $state<TrainingData>({
		version: 1,
		profile: defaultProfile('2026-12-09'),
		entries: {}
	});
	let draft = $state<Profile>({ ...defaultProfile('2026-12-09') });
	const strengthPreferences = $derived(rememberedSettings(data.strengthSettings, data.entries));
	let today = $state('2026-12-09');
	let selectedWeek = $state(0);
	const isSetupOpen = $derived(view === 'settings');

	let isOnline = $state(true);
	const isOfflineReady = $derived(pwa.isOfflineReady);
	let isInstalled = $state(false);
	let isStandalone = $state(false);
	const isUpdateReady = $derived(pwa.isUpdateReady);
	let storageIssue = $state('');
	let message = $state('');
	let setupError = $state('');
	let unreadableData = $state('');
	let installPrompt = $state<InstallPrompt | null>(null);

	let isLogOpen = $state(false);
	let isGuideOpen = $state(false);
	const isGuideLogged = $derived(
		Boolean(data.guidedDraft && isGuideRecorded(data, data.guidedDraft))
	);
	let isPreviewOpen = $state(false);
	let previewSession = $state<Session | null>(null);
	let isGuideChoiceOpen = $state(false);
	let pendingGuideSession = $state<Session | null>(null);
	let guideElement = $state<HTMLDialogElement | null>(null);
	const guideStage = $derived(
		data.guidedDraft ? `${data.guidedDraft.phase}-${data.guidedDraft.step}` : ''
	);
	$effect(() => {
		if (isGuideOpen && guideElement && guideStage) guideElement.scrollTo(0, 0);
	});
	let pendingGuided = $state<GuidedSummary | null>(null);
	let activeSession = $state<Session | null>(null);
	let isNoteOnlyLog = $state(false);
	let actualMiles = $state(0);
	let actualGain = $state(0);
	let actualMinutes = $state(0);
	let notes = $state('');
	let logError = $state('');
	let actualSurface = $state<'outdoor' | 'treadmill'>('outdoor');
	let actualActivity = $state<'run' | 'walk' | 'ruck'>('run');
	let actualPackWeight = $state(0);
	let actualAverageHeartRate = $state<number | undefined>();
	const liveLoad = $derived(
		sessionTrainingLoad(
			{
				status: 'done',
				minutes: actualMinutes,
				averageHeartRate: actualAverageHeartRate,
				heartRateReference:
					data.heartRateSettings ??
					(activeSession ? data.entries[activeSession.id]?.heartRateReference : undefined)
			},
			data.heartRateSettings
		)
	);
	let actualIncline = $state(0);
	let isGainEstimated = $state(false);
	$effect(() => {
		if (isGainEstimated) actualGain = treadmillGain(actualMiles, actualIncline);
	});
	let fileInput = $state<HTMLInputElement | null>(null);
	$effect(() => {
		pwa.isUpdateBlocked =
			isLogOpen ||
			isGuideOpen ||
			isPreviewOpen ||
			isGuideChoiceOpen ||
			(isSetupOpen && JSON.stringify(draft) !== JSON.stringify(data.profile)) ||
			Boolean(storageIssue) ||
			Boolean(unreadableData);
	});
	onDestroy(() => {
		pwa.isUpdateBlocked = false;
	});

	const weeks = $derived(
		buildPlan(data.profile).map((week) => ({
			...week,
			sessions: week.sessions.map((session) =>
				configuredStrengthSession(session, strengthPreferences)
			)
		}))
	);
	const week = $derived(weeks[Math.min(selectedWeek, weeks.length - 1)]);
	const daysToRace = $derived(daysBetween(today, data.profile.raceDate));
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
	const totals = $derived(recordedTotals(weekEntries));
	const actualWeekMiles = $derived(totals.miles);
	const actualWeekGain = $derived(totals.gain);
	const completedStrength = $derived(
		weekEntries.filter((entry) => entry.kind === 'strength' && !entry.isNoteOnly).length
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
				data.entries[session.id]?.status === 'done' &&
				!data.entries[session.id]?.isNoteOnly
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
		const requestedWeek = Number(new URL(window.location.href).searchParams.get('week'));
		if (Number.isInteger(requestedWeek) && requestedWeek >= 1 && requestedWeek <= weeks.length)
			selectedWeek = requestedWeek - 1;
		if (
			view === 'dashboard' &&
			Number.isInteger(requestedWeek) &&
			requestedWeek >= 1 &&
			requestedWeek <= weeks.length
		)
			void goto(resolve(`/week?week=${requestedWeek}`), { replaceState: true });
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
		const displayMode = window.matchMedia('(display-mode: standalone)');
		const updateDisplayMode = () => {
			isStandalone =
				displayMode.matches ||
				(navigator as Navigator & { standalone?: boolean }).standalone === true;
			if (isStandalone) isInstalled = true;
		};
		updateDisplayMode();
		displayMode.addEventListener('change', updateDisplayMode);
		const updateToday = () => {
			today = dateKey(new Date());
		};
		window.addEventListener('focus', updateToday);
		const dayTimer = window.setInterval(updateToday, 60_000);
		return () => {
			window.removeEventListener('focus', updateToday);
			window.clearInterval(dayTimer);
			window.removeEventListener('online', updateOnline);
			window.removeEventListener('offline', updateOnline);
			window.removeEventListener('beforeinstallprompt', captureInstall);
			window.removeEventListener('appinstalled', installed);
			displayMode.removeEventListener('change', updateDisplayMode);
		};
	});

	const saveProfile = (event: SubmitEvent) => {
		event.preventDefault();
		const resolved = resolvePlanProfile(draft);
		setupError = profileError(resolved);
		if (setupError) return;
		persist({ ...data, profile: { ...resolved, isConfirmed: true } });
		selectedWeek = currentWeekIndex(resolved);
		message = 'Plan updated. Existing workout logs are preserved.';
		if (!storageIssue) void goto(resolve('/'));
	};
	const openLog = (session: Session) => {
		pendingGuided = data.entries[session.id]?.guided ?? null;
		activeSession = session;
		const entry = data.entries[session.id];
		isNoteOnlyLog = entry?.isNoteOnly === true;
		actualSurface = entry?.surface ?? session.surface ?? 'outdoor';
		actualActivity = entry?.activityMode ?? 'run';
		actualPackWeight = entry?.packWeightLb ?? 0;
		actualAverageHeartRate = entry?.averageHeartRate;
		actualIncline = entry?.treadmillIncline ?? 0;
		isGainEstimated = entry?.isGainEstimated ?? false;
		actualMiles = entry?.miles ?? 0;
		actualGain = entry?.gain ?? 0;
		actualMinutes = entry?.minutes ?? 0;
		notes = entry?.notes ?? '';
		logError = '';
		isLogOpen = true;
	};
	const addWalk = (date: string) => {
		let stamp = Date.now();
		while (data.entries[`${date}-activity-${stamp}`]) stamp++;
		openLog({
			id: `${date}-activity-${stamp}`,
			date,
			title: 'Walk / ruck',
			kind: 'run',
			miles: 0,
			gain: 0,
			detail: 'Additional walking session.',
			surface: 'outdoor'
		});
		actualActivity = 'ruck';
	};
	const saveLog = (status: Entry['status']) => {
		if (!activeSession) return;
		if (
			![actualMiles, actualGain, actualMinutes].every(Number.isFinite) ||
			actualMiles < 0 ||
			actualMiles > 200 ||
			actualGain < 0 ||
			actualGain > 100000 ||
			actualMinutes < 0 ||
			actualMinutes > 10000 ||
			(actualSurface === 'treadmill' &&
				(!Number.isFinite(actualIncline) || actualIncline < 0 || actualIncline > 30))
		) {
			logError =
				'Enter valid non-negative totals, and treadmill incline from 0–30% when applicable.';
			return;
		}
		if (status === 'done' && !isNoteOnlyLog && actualMinutes <= 0) {
			logError = 'Add the actual time spent on this workout.';
			return;
		}
		if (
			status === 'done' &&
			!isNoteOnlyLog &&
			actualActivity === 'ruck' &&
			(activeSession.kind === 'run' || activeSession.kind === 'race') &&
			(!Number.isFinite(actualPackWeight) || actualPackWeight < 0.1 || actualPackWeight > 300)
		) {
			logError = 'Enter a pack weight greater than 0 and no more than 300 lb.';
			return;
		}
		if (
			status === 'done' &&
			actualAverageHeartRate !== undefined &&
			(!Number.isInteger(actualAverageHeartRate) ||
				actualAverageHeartRate < 30 ||
				actualAverageHeartRate > 250)
		) {
			logError = 'Enter an average heart rate from 30 to 250 bpm, or leave it blank.';
			return;
		}
		const isDistanceSession = activeSession.kind === 'run' || activeSession.kind === 'race';
		const entry: Entry = {
			...(isNoteOnlyLog ? { isNoteOnly: true } : {}),
			date: activeSession.date,
			title: activeSession.title,
			kind: activeSession.kind,
			status,
			miles: status === 'done' && isDistanceSession && !isNoteOnlyLog ? actualMiles : 0,
			gain: status === 'done' && isDistanceSession && !isNoteOnlyLog ? actualGain : 0,
			minutes: status === 'done' && !isNoteOnlyLog ? actualMinutes : 0,

			notes,
			...(status === 'done' && !isNoteOnlyLog && actualAverageHeartRate !== undefined
				? {
						averageHeartRate: actualAverageHeartRate,
						...((data.heartRateSettings ?? data.entries[activeSession.id]?.heartRateReference)
							? {
									heartRateReference: {
										...(data.heartRateSettings ??
											data.entries[activeSession.id]?.heartRateReference)!
									}
								}
							: {})
					}
				: {}),
			...(pendingGuided && activeSession.kind === 'strength' && status === 'done'
				? { guided: pendingGuided }
				: {}),
			...(isDistanceSession && !isNoteOnlyLog
				? {
						surface: actualSurface,
						activityMode: actualActivity,
						...(actualActivity === 'ruck' &&
						Number.isFinite(actualPackWeight) &&
						actualPackWeight > 0 &&
						actualPackWeight <= 300
							? { packWeightLb: actualPackWeight }
							: {}),
						...(actualSurface === 'treadmill'
							? { treadmillIncline: actualIncline, isGainEstimated }
							: {})
					}
				: {})
		};
		persist({
			...data,
			entries: { ...data.entries, [activeSession.id]: entry },
			...(pendingGuided && status === 'done'
				? {
						strengthSettings: rememberedSettings(data.strengthSettings, {
							...data.entries,
							[activeSession.id]: entry
						})
					}
				: {}),
			...(pendingGuided && data.guidedDraft?.session.id === activeSession.id
				? { guidedDraft: null }
				: {})
		});
		pendingGuided = null;
		isLogOpen = false;
		message =
			status === 'done'
				? 'Workout logged on this device.'
				: 'Workout marked skipped. No catch-up mileage added.';
	};
	const changeGuide = (draft: GuidedDraft) => {
		persist(recordGuidedWorkout(data, draft));
	};
	const closeGuide = () => {
		if (data.guidedDraft) {
			if (isGuideLogged) persist({ ...data, guidedDraft: null });
			else changeGuide(pauseGuideWorkout(data.guidedDraft));
		}
		isGuideOpen = false;
	};
	const startGuided = (session: Session) => {
		if (data.guidedDraft && data.guidedDraft.session.id !== session.id) {
			pendingGuideSession = session;
			isGuideChoiceOpen = true;
			return;
		}
		changeGuide(
			data.guidedDraft
				? resumeGuideWorkout(
						refreshGuideRounds(
							data.guidedDraft,
							weeks.flatMap((week) => week.sessions).find((current) => current.id === session.id) ??
								session,
							strengthPreferences
						)
					)
				: createGuide(session, Date.now(), strengthPreferences)
		);
		isGuideOpen = true;
	};
	const reviewGuide = () => {
		if (!data.guidedDraft) return;
		const draft = data.guidedDraft;
		const summary = summarizeGuide(draft);
		openLog(draft.session);
		pendingGuided = summary;
		if (!isGuideLogged) {
			actualMinutes = Math.max(1, Math.ceil((summary.elapsedMs ?? 0) / 60_000));
			notes = guideNotes(summary);
		}
		isGuideOpen = false;
	};
	$effect(() => {
		if (!isGuideOpen && data.guidedDraft) {
			if (isGuideLogged) persist({ ...data, guidedDraft: null });
			else if (
				data.guidedDraft.elapsedMs === undefined ||
				data.guidedDraft.resumedAt != null ||
				data.guidedDraft.status === 'running'
			)
				changeGuide(pauseGuideWorkout(data.guidedDraft));
		}
	});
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
	const applyUpdate = applyPwaUpdate;
</script>

<svelte:head>
	<Title value={pageTitle} />
	<Meta
		name="description"
		content="A local-first trail training planner with configurable race goals, kettlebell strength, and an offline journal."
	/>
</svelte:head>

<A
	class="skip-link fixed top-[-80px] left-4 z-[10] bg-yellow-400 px-5 py-3 text-gray-950 dark:bg-yellow-400 [&:focus]:top-4"
	href="#main"
>
	Skip to training
</A>
<Div
	class={`app-shell grid min-h-[100dvh] grid-cols-[248px_minmax(0,_1fr)] max-[1200px]:grid-cols-[216px_minmax(0,_1fr)] max-[960px]:grid-cols-1 [&.is-standalone]:grid-cols-1 [&.is-standalone]:pb-[calc(84px_+_env(safe-area-inset-bottom))] [@media(display-mode:_standalone)]:grid-cols-1 [@media(display-mode:_standalone)]:pb-[calc(84px_+_env(safe-area-inset-bottom))] ${isStandalone ? 'is-standalone' : ''}`}
>
	<Aside
		class="sidebar sticky top-0 flex h-[100dvh] flex-col border-r border-r-gray-200 bg-white px-5 pt-8 pb-5 max-[1200px]:px-4 max-[960px]:[position:static] max-[960px]:h-auto max-[960px]:border-r-0 max-[960px]:border-b max-[960px]:border-r-[color:currentColor] max-[960px]:border-b-gray-200 max-[960px]:px-6 max-[960px]:pt-5 max-[960px]:pb-0 max-[480px]:px-4 max-[480px]:pt-5 max-[480px]:pb-0 dark:border-r-gray-700 dark:bg-gray-900 max-[960px]:dark:border-b-gray-700 [&_nav]:mt-12 [&_nav]:grid [&_nav]:gap-1 max-[960px]:[&_nav]:mt-5 max-[960px]:[&_nav]:flex max-[960px]:[&_nav]:gap-2 max-[960px]:[&_nav]:overflow-x-auto max-[480px]:[&_nav]:mx-[-8px] max-[480px]:[&_nav]:gap-0 [.is-standalone_&]:hidden [@media(display-mode:_standalone)]:hidden"
	>
		<A
			class="wordmark flex items-center gap-3 px-2 py-0 text-[19px] font-semibold tracking-[-0.5px] no-underline [&_>_svg]:text-yellow-900 [&_>_svg]:dark:text-yellow-300"
			href={resolve('/')}
			aria-label="Ultra Coach home"
		>
			<Mountain size={24} strokeWidth={1.5} /><Span>
				Ultra Coach<Span
					class="wordmark-sub mt-1 block text-[11px] font-normal tracking-[0] text-gray-600 max-[960px]:hidden max-[720px]:text-[13px] dark:text-gray-400"
				>
					The work behind your next start line
				</Span>
			</Span>
		</A>
		<Nav aria-label="Training views">
			{#each navigationItems as item (item.id)}
				<A
					class={`nav-button ${view === item.id ? 'is-active' : ''}` +
						' flex w-full items-center gap-3 rounded-md border-0 border-solid border-[color:currentColor] bg-transparent p-3 text-left text-[14px] leading-[20px] font-normal text-gray-600 max-[960px]:w-auto max-[960px]:p-3 max-[960px]:text-[14px] max-[960px]:whitespace-nowrap max-[720px]:text-[16px] max-[480px]:gap-[6px] max-[480px]:px-2 max-[480px]:text-[13px] dark:text-gray-400 max-[480px]:[&_svg]:hidden [&.is-active]:bg-yellow-50 [&.is-active]:text-gray-900 [&.is-active]:[box-shadow:inset_3px_0_var(--color-yellow-400)] max-[960px]:[&.is-active]:rounded-none max-[960px]:[&.is-active]:bg-transparent max-[960px]:[&.is-active]:[box-shadow:inset_0_-3px_var(--color-yellow-400)] [&.is-active]:dark:bg-yellow-950 [&.is-active]:dark:text-gray-100 max-[960px]:[&.is-active]:dark:bg-transparent max-[960px]:[&.is-active]:dark:bg-transparent [&.is-active:hover]:bg-yellow-50 max-[960px]:[&.is-active:hover]:bg-transparent [&.is-active:hover]:dark:bg-yellow-950 max-[960px]:[&.is-active:hover]:dark:bg-transparent [&:hover]:bg-gray-100 [&:hover]:text-gray-900 [&:hover]:dark:bg-gray-800 [&:hover]:dark:text-gray-100'}
					aria-current={view === item.id ? 'page' : undefined}
					href={resolve(item.href)}
				>
					<item.icon size={18} strokeWidth={1.5} />{item.label}
				</A>
			{/each}
			<A
				class="nav-button hidden items-center gap-2 px-3 py-3 text-[12px] whitespace-nowrap text-gray-600 max-[960px]:flex max-[720px]:text-[14px] max-[480px]:px-2 max-[480px]:text-[13px] dark:text-gray-400"
				href={resolve('/settings')}
				aria-current={isSetupOpen ? 'page' : undefined}
			>
				<Settings2 size={18} strokeWidth={1.5} />Plan settings
			</A>
		</Nav>
		<Div
			class="sidebar-race mx-3 mt-12 mb-6 flex flex-col text-[13px] max-[960px]:hidden max-[720px]:text-[15px] [&_strong]:mt-4 [&_strong]:font-normal"
		>
			<Span
				class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
			>
				The objective
			</Span><Span
				class="race-number [font-family:'Arial_Narrow',_'Helvetica_Neue',_sans-serif] text-[80px] leading-[1.2] font-medium tracking-[-6px] tabular-nums [&_span]:ml-2 [&_span]:[font-family:'Segoe_UI',_sans-serif] [&_span]:text-[18px] [&_span]:tracking-[0]"
			>
				{number(data.profile.raceMiles)}<Span>mi</Span>
			</Span><Span>{number(data.profile.raceGain)} ft of climbing</Span><Strong>
				{formatDate(data.profile.raceDate, { month: 'long', day: 'numeric', year: 'numeric' })}
			</Strong>
			<Div class="race-rule mx-0 mt-6 mb-4 h-[3px] w-10 bg-yellow-400 dark:bg-yellow-400"></Div>
			<Span class="muted text-gray-600 dark:text-gray-400">
				{daysToRace > 0
					? `${daysToRace} days to the start line`
					: daysToRace === 0
						? 'Race day. Trust the work.'
						: 'Beyond the finish line'}
			</Span>
		</Div>
		<Div class="sidebar-bottom mt-auto max-[960px]:hidden">
			<A
				class={`nav-button flex w-full items-center gap-3 rounded-md border-0 border-solid border-[color:currentColor] bg-transparent p-3 text-left text-[14px] leading-[20px] font-normal text-gray-600 max-[960px]:w-auto max-[960px]:p-3 max-[960px]:text-[14px] max-[960px]:whitespace-nowrap max-[720px]:text-[16px] max-[480px]:gap-[6px] max-[480px]:px-2 max-[480px]:text-[13px] dark:text-gray-400 max-[480px]:[&_svg]:hidden [&.is-active]:bg-yellow-50 [&.is-active]:text-gray-900 [&.is-active]:[box-shadow:inset_3px_0_var(--color-yellow-400)] max-[960px]:[&.is-active]:rounded-none max-[960px]:[&.is-active]:bg-transparent max-[960px]:[&.is-active]:[box-shadow:inset_0_-3px_var(--color-yellow-400)] [&.is-active]:dark:bg-yellow-950 [&.is-active]:dark:text-gray-100 max-[960px]:[&.is-active]:dark:bg-transparent max-[960px]:[&.is-active]:dark:bg-transparent [&.is-active:hover]:bg-yellow-50 max-[960px]:[&.is-active:hover]:bg-transparent [&.is-active:hover]:dark:bg-yellow-950 max-[960px]:[&.is-active:hover]:dark:bg-transparent [&:hover]:bg-gray-100 [&:hover]:text-gray-900 [&:hover]:dark:bg-gray-800 [&:hover]:dark:text-gray-100 ${isSetupOpen ? 'is-active' : ''}`}
				aria-current={isSetupOpen ? 'page' : undefined}
				href={resolve('/settings')}
			>
				<Settings2 size={18} strokeWidth={1.5} />Plan settings
			</A><Span
				class="device-note block px-3 pt-5 pb-1 text-[12px] leading-[1.7] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
			>
				Your plan. Your device.<Br />Saved locally. No subscription.
			</Span>
		</Div>
	</Aside>
	<Div class="workspace min-w-0">
		<Header
			class="topbar flex min-h-16 items-center justify-between border-b border-b-gray-200 px-10 py-4 text-[12px] text-gray-600 max-[1200px]:px-6 max-[960px]:min-h-12 max-[960px]:py-3 max-[720px]:text-[14px] max-[480px]:px-4 max-[480px]:text-[12px] dark:border-b-gray-700 dark:text-gray-400 [.is-standalone_&]:sticky [.is-standalone_&]:top-0 [.is-standalone_&]:z-[5] [.is-standalone_&]:bg-gray-50 [.is-standalone_&]:pt-[calc(16px_+_env(safe-area-inset-top))] [.is-standalone_&]:dark:bg-gray-950 [@media(display-mode:_standalone)]:sticky [@media(display-mode:_standalone)]:top-0 [@media(display-mode:_standalone)]:z-[5] [@media(display-mode:_standalone)]:bg-gray-50 [@media(display-mode:_standalone)]:pt-[calc(16px_+_env(safe-area-inset-top))] [@media(display-mode:_standalone)]:dark:bg-gray-950"
		>
			<Span>
				{#if isStandalone}<Strong
						class="app-title text-[16px] font-semibold text-gray-900 dark:text-gray-100"
					>
						Ultra Coach
					</Strong>{:else}Training / {view === 'dashboard'
						? 'Dashboard'
						: view === 'day'
							? 'Daily training'
							: view === 'week'
								? 'Weekly plan'
								: view === 'season'
									? 'Season overview'
									: view === 'strength'
										? 'Strength library'
										: view === 'settings'
											? 'Plan settings'
											: 'Journal'}{/if}
			</Span><Span class="connection flex items-center gap-2">
				{#if !isOnline}<WifiOff size={16} /> Offline{#if isOfflineReady}
						· ready{/if}{:else}<Span
						class="status-dot h-[6px] w-[6px] rounded-full bg-gray-600 dark:bg-gray-400"
					></Span>{isOfflineReady ? 'Available offline' : 'On this device'}{/if}
			</Span>
		</Header>
		<Main
			id="main"
			class="main-content mx-auto my-0 max-w-360 px-10 py-8 max-[1200px]:px-6 max-[1200px]:py-8 max-[480px]:px-4 max-[480px]:py-6 min-[1600px]:pt-10"
			tabindex={-1}
		>
			{#if data.guidedDraft && !isGuideOpen}<Section
					class="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-md border border-yellow-400 bg-yellow-50 p-4 text-[13px] max-[720px]:text-[15px] dark:bg-yellow-950"
					aria-label="Saved guided session"
				>
					<Span>Saved strength session: <Strong>{data.guidedDraft.session.title}</Strong></Span><Div
						class="flex gap-3"
					>
						<Button
							type="button"
							class="px-3 font-medium underline"
							onclick={() => {
								if (data.guidedDraft) startGuided(data.guidedDraft.session);
							}}
						>
							Resume guided workout
						</Button><Button
							type="button"
							class="px-3 text-[12px] underline max-[720px]:text-[14px]"
							onclick={() => {
								if (
									window.confirm(
										'Discard the saved guided progress? Existing journal logs will be kept.'
									)
								)
									persist({ ...data, guidedDraft: null });
							}}
						>
							Discard guide
						</Button>
					</Div>
				</Section>{/if}
			{#if storageIssue}<Div
					class="notice warning mb-6 flex items-center justify-between gap-4 border border-l-[3px] border-solid border-gray-200 border-l-yellow-400 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:border-l-yellow-400 dark:bg-gray-800"
					role="alert"
				>
					{storageIssue}
				</Div>{/if}
			{#if isUpdateReady}<Div
					class="notice sticky top-20 z-10 mb-6 flex items-center justify-between gap-4 border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
				>
					{pwa.isApplying
						? 'Loading the new version…'
						: pwa.isUpdateBlocked
							? 'An update is downloaded. Save or close your edits to load it. Saved logs will be kept.'
							: 'A new version is ready. Your saved logs will be kept.'}<Button
						disabled={pwa.isUpdateBlocked || pwa.isApplying}
						type="button"
						class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
						onclick={applyUpdate}
					>
						Update app
					</Button>
				</Div>{/if}
			{#if message}<Div
					class="notice mb-6 flex items-center justify-between gap-4 border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
					role="status"
				>
					<Span>{message}</Span><Button
						type="button"
						class="icon-button inline-flex min-w-12 items-center justify-center rounded-md border border-solid border-gray-200 bg-white p-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&:hover:not(:disabled)]:bg-gray-100 [&:hover:not(:disabled)]:dark:bg-gray-800"
						aria-label="Dismiss message"
						onclick={() => {
							message = '';
						}}
					>
						<X size={16} />
					</Button>
				</Div>{/if}
			{#if !data.profile.isConfirmed && view !== 'settings'}<Div
					class="provisional mb-10 flex items-center gap-8 border border-solid border-gray-200 bg-yellow-50 px-6 py-5 text-[13px] text-gray-600 max-[960px]:gap-6 max-[720px]:text-[15px] max-[480px]:mb-8 max-[480px]:flex-col max-[480px]:items-start max-[480px]:gap-4 max-[480px]:p-4 dark:border-gray-700 dark:bg-yellow-950 dark:text-gray-400 [&_strong]:mb-1 [&_strong]:block [&_strong]:text-gray-900 [&_strong]:dark:text-gray-100"
				>
					<Span>
						<Strong>A starting point, not a fitness assessment</Strong>April 23, 2027 is assumed.
						Sample inputs: 25 mi/week, 1,500 ft gain, 10-mile long run, 16 peak running hours, and
						15 min/mi trail pace. Confirm these before using the suggestions.
					</Span><A
						class="button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
						href={resolve('/settings')}
					>
						Set my baseline <ChevronRight size={16} />
					</A>
				</Div>{/if}
			{#if isSetupOpen}
				<Section
					id="plan-settings"
					class="settings-panel mb-10 rounded-lg border border-solid border-gray-200 bg-white p-6 max-[480px]:p-5 dark:border-gray-700 dark:bg-gray-900 [&_>_p]:mb-6 [&_>_p]:max-w-200 [&_>_p]:text-[13px] [&_>_p]:text-gray-600 [&_>_p]:max-[720px]:text-[15px] [&_>_p]:dark:text-gray-400"
					aria-labelledby="settings-title"
				>
					<Div
						class="section-heading mb-6 flex items-center justify-between gap-4 [&_.small-label]:mb-1"
					>
						<Div>
							<Span
								class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
							>
								Make the plan yours
							</Span>
							<H1 id="settings-title" class="text-[24px]">Race & training baseline</H1>
						</Div>
						<A
							class="icon-button inline-flex min-h-12 min-w-12 items-center justify-center rounded-md border border-solid border-gray-200 bg-white p-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&:hover:not(:disabled)]:bg-gray-100 [&:hover:not(:disabled)]:dark:bg-gray-800"
							aria-label="Close plan settings"
							href={resolve('/')}
						>
							<X size={18} />
						</A>
					</Div>
					<P>
						Use your consistent average from the last 4–6 weeks. Choose your race and running and
						strength frequency. Suggested mode calculates peak targets for you from the goal,
						baseline, time budget, and published-plan references. Seven strength days means two main
						weighted days plus five light support days. Taper and race preparation reduce frequency.
					</P>
					<Form
						onsubmit={saveProfile}
						class="profile-form grid grid-cols-3 gap-5 max-[720px]:grid-cols-2 max-[480px]:grid-cols-1"
					>
						<Label>
							Weekday running surface
							<Select bind:value={draft.weekdayRunMode}>
								<Option value="treadmill">Treadmill · Monday–Friday</Option>
								<Option value="outdoor">Outdoors</Option>
							</Select>
						</Label>
						<Div>
							<NumberInput
								label="Treadmill maximum incline · %"
								type="number"
								min="0"
								max="30"
								step="0.5"
								bind:value={draft.treadmillMaxIncline}
								required
							/>
						</Div>
						<P
							class="form-wide col-span-full text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
						>
							Enter your machine’s actual limit; 12% is only an editable starting value. This
							setting changes weekday run instructions, not the mileage budget. Weekends retain
							outdoor terrain goals. Change back to outdoors when the winter routine ends.
						</P>
						<Label class="form-wide col-[1_/_-1]">
							Goal / race name<Input
								type="text"
								maxlength={100}
								bind:value={draft.raceName}
								required
							/>
						</Label>
						<Div>
							<NumberInput
								label="Race distance · mi"
								type="number"
								min="3"
								max="200"
								step="0.1"
								bind:value={draft.raceMiles}
								required
							/>
						</Div>
						<Div>
							<NumberInput
								label="Race elevation gain · ft"
								type="number"
								min="0"
								max="100000"
								step="1"
								bind:value={draft.raceGain}
								required
							/>
						</Div>
						<Label>
							Running days / week<Select bind:value={draft.runDays}>
								<Option value={4}>4 · Tue, Thu, Sat, Sun</Option><Option value={5}>
									5 · Tue–Thu, Sat, Sun
								</Option><Option value={6}>6 · Tue–Sun</Option><Option value={7}>
									7 · every day
								</Option>
							</Select>
						</Label>
						<Label>
							Strength days / week<Select bind:value={draft.strengthDays}>
								{#each [0, 1, 2, 3, 4, 5, 6, 7] as count (count)}<Option value={count}>
										{count}{count > 2
											? ` · 2 main + ${count - 2} light support`
											: count === 2
												? ' · recommended main sessions'
												: ''}
									</Option>{/each}
							</Select>
						</Label>
						<Label>
							Goal focus<Select bind:value={draft.goalFocus}>
								<Option value="finish">Finish-focused build</Option><Option value="strong">
									Stronger performance build
								</Option>
							</Select>
						</Label>
						<Label>
							Plan targets<Select bind:value={draft.targetMode}>
								<Option value="suggested">Suggest targets for me</Option><Option value="manual">
									Set my own peak targets
								</Option>
							</Select>
						</Label>
						<Div>
							<NumberInput
								label="Peak run / hike hours available"
								type="number"
								min="1"
								max="60"
								step="0.5"
								bind:value={draft.peakRunHours}
								required
							/>
						</Div>
						<Div>
							<NumberInput
								label="Typical trail pace · min/mi"
								type="number"
								min="5"
								max="40"
								step="0.5"
								bind:value={draft.trailPace}
								required
							/>
						</Div>
						<Label>
							Plan start<Input type="date" bind:value={draft.startDate} required />
						</Label><Label>
							Race date<Input type="date" bind:value={draft.raceDate} required />
						</Label><Div>
							<NumberInput
								label="Current weekly miles"
								type="number"
								min="5"
								max="100"
								step="1"
								bind:value={draft.weeklyMiles}
								required
							/>
						</Div><Div>
							<NumberInput
								label="Current weekly gain · ft"
								type="number"
								min="0"
								max="30000"
								step="50"
								bind:value={draft.weeklyGain}
								required
							/>
						</Div><Div>
							<NumberInput
								label="Recent longest run · mi"
								type="number"
								min="1"
								max="40"
								bind:value={draft.longestRun}
								required
							/>
						</Div>{#if draft.targetMode === 'manual'}<Div>
								<NumberInput
									label="Desired peak · mi/week"
									type="number"
									min="5"
									max="100"
									bind:value={draft.peakMiles}
									required
								/>
							</Div>
							<Div>
								<NumberInput
									label="Peak weekly gain · ft"
									type="number"
									min="0"
									max="50000"
									step="50"
									bind:value={draft.peakGain}
									required
								/>
							</Div>{/if}
						<Div class="form-wide col-[1_/_-1]"><PlanRecommendation profile={draft} /></Div>
						<Div>
							<NumberInput
								label="Build progression · %"
								type="number"
								min="0"
								max="8"
								step="0.5"
								bind:value={draft.growthPercent}
								required
							/>
						</Div>
						<Label class="form-wide col-[1_/_-1]">
							Available kettlebells<Input
								type="text"
								maxlength={120}
								bind:value={draft.kettlebells}
								placeholder="e.g. 12 kg, 16 kg, 24 kg"
							/>
						</Label>
						<P
							class="form-wide form-hint col-[1_/_-1] text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
						>
							Peak is a ceiling, not a promise. Build progression is a configurable heuristic, not a
							scientifically validated safety threshold. Every fourth week backs off. Elevation
							grows separately. Keep a week steady or lower the baseline if recovery is poor; the
							app never increases targets from your completion rate.
						</P>
						{#if setupError}<P
								class="form-wide error col-[1_/_-1] text-[13px] text-red-700 max-[720px]:text-[15px] dark:text-red-400"
								role="alert"
							>
								{setupError}
							</P>{/if}
						<Div class="form-wide col-[1_/_-1]">
							<Button
								type="submit"
								class="button-primary inline-flex items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
							>
								Save baseline & rebuild
							</Button>
						</Div>
					</Form>
				</Section>
				<HeartRateSettings
					settings={data.heartRateSettings}
					onChange={(heartRateSettings: HeartRateProfile | undefined) =>
						persist({ ...data, heartRateSettings })}
				/>
				<StrengthSettings
					settings={strengthPreferences}
					onChange={(strengthSettings: StrengthPreferences) =>
						persist({ ...data, strengthSettings })}
				/>
			{/if}
			{#if week && view !== 'settings'}
				<Div
					class="page-heading mb-10 flex items-end justify-between gap-8 max-[480px]:mb-8 [&_h1]:[font-family:Georgia,_'Times_New_Roman',_serif] [&_h1]:text-[clamp(32px,_3.3vw,_48px)] [&_h1]:leading-[1.12] [&_h1]:font-normal [&_h1]:tracking-[-1.5px] max-[480px]:[&_h1]:text-[36px] [&_p]:mt-3 [&_p]:text-[14px] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[16px] max-[480px]:[&_p]:text-[15px] [&_p]:dark:text-gray-400"
				>
					<Div>
						<Span
							class="eyebrow mb-3 block text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
						>
							{number(data.profile.raceMiles)} miles · {number(data.profile.raceGain)} ft · {formatDate(
								data.profile.raceDate
							)}
						</Span>
						<H1>
							{view === 'dashboard'
								? 'Training dashboard'
								: view === 'day'
									? 'Daily training'
									: view === 'week'
										? 'The work this week'
										: view === 'season'
											? `The road to ${number(data.profile.raceMiles)} miles`
											: view === 'strength'
												? 'Strong up. Steady down.'
												: 'Every mile has a story'}
						</H1>
						<P>
							{view === 'dashboard'
								? 'Your goal, today’s work, and the training you have recorded.'
								: view === 'day'
									? 'Your scheduled runs and exercises, one date at a time.'
									: view === 'week'
										? 'Build the engine. Strengthen the chassis. Leave room to recover.'
										: view === 'season'
											? `${weeks.length} weeks of endurance, strength, and deliberate recovery.`
											: view === 'strength'
												? 'Main weighted sessions, supported by short, light practice on additional days.'
												: 'Actual work, honest effort, and the things you learned.'}
						</P>
					</Div>
					<Div
						class="heading-meta shrink-0 pb-1 text-right text-[11px] text-gray-600 max-[1200px]:hidden max-[720px]:text-[13px] dark:text-gray-400 [&_strong]:mt-2 [&_strong]:block [&_strong]:text-[12px] [&_strong]:font-normal [&_strong]:text-gray-900 [&_strong]:max-[720px]:text-[14px] [&_strong]:dark:text-gray-100"
					>
						{data.profile.isConfirmed
							? 'Your training block'
							: 'Provisional training block'}<Strong>
							{formatDate(data.profile.startDate)} — {formatDate(data.profile.raceDate)}
						</Strong>
					</Div>
				</Div>
				{#if view === 'week'}
					<Div
						class="week-toolbar flex items-center justify-between gap-6 border-b border-b-gray-200 pb-6 dark:border-b-gray-700"
					>
						<Div
							class="week-selector flex items-center gap-5 max-[480px]:gap-3 [&_>_div_>_span]:mt-1 [&_>_div_>_span]:block [&_>_div_>_span]:text-[12px] [&_>_div_>_span]:text-gray-600 [&_>_div_>_span]:max-[720px]:text-[14px] [&_>_div_>_span]:dark:text-gray-400 [&_h2]:text-[20px] [&_h2]:font-medium [&_h2]:tabular-nums [&_h2_span]:text-[14px] [&_h2_span]:text-gray-600 [&_h2_span]:max-[720px]:text-[16px] [&_h2_span]:dark:text-gray-400"
						>
							<Button
								type="button"
								class="icon-button inline-flex min-w-12 items-center justify-center rounded-md border border-solid border-gray-200 bg-white p-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&:hover:not(:disabled)]:bg-gray-100 [&:hover:not(:disabled)]:dark:bg-gray-800"
								aria-label="Previous week"
								disabled={selectedWeek === 0}
								onclick={() => {
									selectedWeek--;
								}}
							>
								<ChevronLeft size={18} />
							</Button>
							<Div>
								<H2>
									Week {String(selectedWeek + 1).padStart(2, '0')}
									<Span>/ {weeks.length}</Span>
								</H2>
								<Span>{formatDate(week.start)} – {formatDate(addDays(week.start, 6))}</Span>
							</Div>
							<Button
								type="button"
								class="icon-button inline-flex min-w-12 items-center justify-center rounded-md border border-solid border-gray-200 bg-white p-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&:hover:not(:disabled)]:bg-gray-100 [&:hover:not(:disabled)]:dark:bg-gray-800"
								aria-label="Next week"
								disabled={selectedWeek >= weeks.length - 1}
								onclick={() => {
									selectedWeek++;
								}}
							>
								<ChevronRight size={18} />
							</Button>
						</Div>
						<Div
							class="week-phase flex items-center gap-3 text-[12px] max-[720px]:gap-2 max-[720px]:text-[14px] max-[480px]:text-[13px] [&_.action-link]:ml-4 [&_.action-link]:text-gray-600 max-[720px]:[&_.action-link]:hidden [&_.action-link]:dark:text-gray-400"
						>
							<Span
								class="phase-line block h-[3px] w-5 bg-yellow-400 max-[480px]:hidden dark:bg-yellow-400"
							></Span>{week.phase}<Button
								type="button"
								class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
								onclick={() => {
									selectedWeek = currentWeekIndex(data.profile);
								}}
							>
								Current week
							</Button>
						</Div>
					</Div>
					<Div
						class="weekly-stats grid grid-cols-4 px-0 pt-7 pb-8 max-[720px]:grid-cols-2 max-[720px]:gap-6 [&_>_div]:border-l [&_>_div]:border-l-gray-200 [&_>_div]:pl-6 [&_>_div]:dark:border-l-gray-700 [&_>_div:first-child]:border-0 [&_>_div:first-child]:border-solid [&_>_div:first-child]:border-[color:currentColor] [&_>_div:first-child]:pl-0 max-[720px]:[&_>_div:nth-child(3)]:border-0 max-[720px]:[&_>_div:nth-child(3)]:border-solid max-[720px]:[&_>_div:nth-child(3)]:border-[color:currentColor] max-[720px]:[&_>_div:nth-child(3)]:pl-0 [&_small]:ml-2 [&_small]:text-[13px] [&_small]:font-normal [&_small]:tracking-[0] [&_small]:text-gray-600 [&_small]:max-[720px]:text-[15px] [&_small]:dark:text-gray-400 [&_span]:block [&_span]:text-[12px] [&_span]:text-gray-600 [&_span]:max-[720px]:text-[14px] [&_span]:dark:text-gray-400 [&_strong]:mx-0 [&_strong]:mt-2 [&_strong]:mb-1 [&_strong]:block [&_strong]:text-[32px] [&_strong]:leading-[1.5] [&_strong]:font-medium [&_strong]:tracking-[-1px] [&_strong]:tabular-nums max-[480px]:[&_strong]:text-[30px]"
					>
						<Div>
							<Span>Running distance</Span><Strong>
								{number(week.miles)}<Small>mi</Small>
							</Strong><Span>{number(actualWeekMiles)} mi logged</Span>
						</Div>
						<Div>
							<Span>Elevation gain</Span><Strong>{number(week.gain)}<Small>ft</Small></Strong><Span>
								{number(actualWeekGain)} ft logged
							</Span>
						</Div>
						<Div>
							<Span>Strength sessions</Span><Strong>
								{week.sessions.filter((session) => session.kind === 'strength').length}<Small>
									sessions
								</Small>
							</Strong><Span>{completedStrength} completed</Span>
						</Div>
						<Div>
							<Span>Workouts recorded</Span><Strong>
								{doneSessions}<Small>/ {totalSessions}</Small>
							</Strong><Progress
								value={doneSessions}
								max={Math.max(1, totalSessions)}
								aria-label="Weekly workouts completed"
							></Progress>
						</Div>
					</Div>
				{/if}
				{#if view === 'week'}<TreadmillGuide profile={data.profile} />{/if}
				{#if view === 'week' || view === 'season'}<BuildChart {weeks} bind:selectedWeek />{/if}
				{#if view === 'season'}<TrainingLoad
						entries={data.entries}
						{today}
						settings={data.heartRateSettings}
						goals={data.trainingLoadGoals}
						onGoalsChange={(trainingLoadGoals: TrainingLoadGoals) =>
							persist({ ...data, trainingLoadGoals })}
					/><ProgressChart {weeks} entries={data.entries} {today} />{/if}
				{#if view === 'dashboard'}<Dashboard
						profile={data.profile}
						trainingLoadGoals={data.trainingLoadGoals}
						onLoadGoalsChange={(trainingLoadGoals: TrainingLoadGoals) =>
							persist({ ...data, trainingLoadGoals })}
						{weeks}
						entries={data.entries}
						heartRateSettings={data.heartRateSettings}
						{today}
						onLog={openLog}
						onGuide={startGuided}
					/>{:else if view === 'week'}
					<Div
						class="training-grid grid grid-cols-[minmax(0,_1fr)_248px] gap-8 max-[1200px]:grid-cols-[minmax(0,_1fr)_208px] max-[1200px]:gap-6 max-[960px]:grid-cols-[minmax(0,_1fr)_248px] max-[720px]:grid-cols-1"
					>
						<Section aria-labelledby="schedule-title">
							<Div
								class="section-heading schedule-heading mb-5 mb-6 flex items-center items-end justify-between gap-4 [&_.small-label]:mb-1 [&_>_span]:text-[11px] [&_>_span]:whitespace-nowrap [&_>_span]:text-gray-600 [&_>_span]:max-[720px]:text-[13px] [&_>_span]:dark:text-gray-400 max-[480px]:[&_h2]:text-[16px]"
							>
								<H2 id="schedule-title">Seven days. A little stronger.</H2>
								<Span>
									{week.sessions.filter((session) => session.kind === 'run').length} runs · {week.sessions.filter(
										(session) => session.kind === 'strength'
									).length} lifts
								</Span>
							</Div>
							<Div class="schedule border-t border-t-gray-200 dark:border-t-gray-700">
								{#each Array.from(new Set(week.sessions.map((session) => session.date))) as date (date)}
									<Div
										class={`day-row ${date === today ? 'is-today' : ''}` +
											' flex gap-5 border-b border-b-gray-200 px-0 py-6 max-[480px]:gap-3 dark:border-b-gray-700'}
									>
										<Div
											class="day-date flex [flex:0_0_40px] flex-col items-center pt-1 max-[480px]:[flex-basis:32px] [&_>_span]:text-[12px] [&_>_span]:text-gray-600 [&_>_span]:max-[720px]:text-[14px] [&_>_span]:dark:text-gray-400 [&_>_strong]:text-[24px] [&_>_strong]:leading-[1.5] [&_>_strong]:font-normal [&_>_strong]:tabular-nums [&_small]:text-[10px] [&_small]:text-yellow-900 [&_small]:max-[720px]:text-[12px] [&_small]:dark:text-yellow-300 [.is-today_&_strong]:w-9 [.is-today_&_strong]:rounded-[4px] [.is-today_&_strong]:bg-yellow-400 [.is-today_&_strong]:text-center [.is-today_&_strong]:text-gray-950 [.is-today_&_strong]:dark:bg-yellow-400"
										>
											<Span>{formatDate(date, { weekday: 'short' })}</Span><Strong>
												{formatDate(date, { day: 'numeric' })}
											</Strong>{#if date === today}<Small>Today</Small>{/if}
										</Div>
										<Div class="day-sessions min-w-0 [flex:1]">
											{#each week.sessions.filter((session) => session.date === date) as session (session.id)}
												<WeekSession
													{session}
													entry={data.entries[session.id]}
													rounds={(session.workout
														? strengthPreferences[session.workout]?.rounds
														: undefined) ??
														session.sets ??
														week.strengthSets}
													onLog={openLog}
													onGuide={startGuided}
													onPreview={(session: Session) => {
														previewSession = session;
														isPreviewOpen = true;
													}}
												/>
											{/each}
										</Div>
									</Div>
								{/each}
							</Div>
						</Section>
						<Aside
							class="training-notes max-[720px]:grid max-[720px]:grid-cols-2 max-[720px]:gap-6 max-[480px]:grid-cols-1 max-[720px]:[&_.intent-note]:col-[1_/_-1]"
						>
							<Section
								class="intent-note border-t-[3px] border-t-yellow-400 bg-yellow-50 p-6 max-[1200px]:p-5 dark:border-t-yellow-400 dark:bg-yellow-950 [&_h2]:mx-0 [&_h2]:my-4 [&_h2]:[font-family:Georgia,_serif] [&_h2]:text-[26px] [&_h2]:leading-[1.15] [&_h2]:font-normal max-[720px]:[&_h2]:mx-0 max-[720px]:[&_h2]:my-3 max-[720px]:[&_h2]:text-[28px] [&_p]:text-[12px] [&_p]:leading-[1.8] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400"
							>
								<Span
									class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
								>
									This week’s intent
								</Span>
								<H2>
									{week.phase === 'Recovery'
										? 'Make space for adaptation.'
										: week.phase === 'Taper' || week.phase === 'Race week'
											? 'Fresh legs are the goal.'
											: 'Consistency over heroics.'}
								</H2>
								<P>{week.focus}</P>
							</Section>
							<Section
								class="note-section border-b border-b-gray-200 px-1 py-6 max-[720px]:px-0 max-[720px]:pt-0 max-[720px]:pb-5 dark:border-b-gray-700 [&_.action-link]:mt-2 [&_.action-link]:text-[11px] [&_.action-link]:[white-space:normal] [&_.action-link]:max-[720px]:text-[13px] [&_>_svg]:mb-3 [&_>_svg]:text-gray-600 [&_>_svg]:dark:text-gray-400 [&_h3]:mb-2 [&_p]:text-[12px] [&_p]:leading-[1.8] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400"
							>
								<Dumbbell size={20} strokeWidth={1.5} />
								<H3>Strength that travels</H3>
								<P>
									Climbing asks for force. Descending asks for control. Train both, with slow
									lowering and single-leg work.
								</P>
								<A
									class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
									href={resolve('/strength')}
								>
									Open kettlebell program <ChevronRight size={16} />
								</A>
							</Section>
							<Section
								class="note-section border-b border-b-gray-200 px-1 py-6 max-[720px]:px-0 max-[720px]:pt-0 max-[720px]:pb-5 dark:border-b-gray-700 [&_.action-link]:mt-2 [&_.action-link]:text-[11px] [&_.action-link]:[white-space:normal] [&_.action-link]:max-[720px]:text-[13px] [&_>_svg]:mb-3 [&_>_svg]:text-gray-600 [&_>_svg]:dark:text-gray-400 [&_h3]:mb-2 [&_p]:text-[12px] [&_p]:leading-[1.8] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400"
							>
								<H3>Keep the easy days easy</H3>
								<P>
									Keep easy runs at conversational effort. Hike the steep stuff. Mileage and gain
									are ceilings; choose time and recovery over forcing both.
								</P>
							</Section>
							<Section
								class="note-section border-b border-b-gray-200 px-1 py-6 max-[720px]:px-0 max-[720px]:pt-0 max-[720px]:pb-5 dark:border-b-gray-700 [&_.action-link]:mt-2 [&_.action-link]:text-[11px] [&_.action-link]:[white-space:normal] [&_.action-link]:max-[720px]:text-[13px] [&_>_svg]:mb-3 [&_>_svg]:text-gray-600 [&_>_svg]:dark:text-gray-400 [&_h3]:mb-2 [&_p]:text-[12px] [&_p]:leading-[1.8] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400"
							>
								<H3>Listen, then adjust</H3>
								<P>
									If pain changes your stride, stop. Persistent pain or unusual fatigue calls for
									rest and a qualified clinician or coach. Never cram missed sessions into the next
									week.
								</P>
							</Section>
						</Aside>
					</Div>
				{:else if view === 'day'}<DayPlan
						{weeks}
						{today}
						entries={data.entries}
						onLog={openLog}
						onGuide={startGuided}
						onAddWalk={addWalk}
						heartRateSettings={data.heartRateSettings}
					/>{:else if view === 'season'}
					<PlanRecommendation profile={data.profile} />
					<Div
						class="season-summary grid grid-cols-3 gap-6 pb-8 max-[720px]:gap-4 [&_p]:text-[12px] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400 [&_strong]:block [&_strong]:text-[24px] [&_strong]:font-medium [&_strong]:text-gray-900 [&_strong]:tabular-nums max-[720px]:[&_strong]:text-[20px] [&_strong]:dark:text-gray-100"
					>
						<P><Strong>{peakMiles} mi</Strong> projected peak week</P>
						<P><Strong>{number(peakGain)} ft</Strong> projected peak gain</P>
						<P>
							<Strong>{data.profile.raceMiles >= 50 ? 3 : 2} weeks</Strong> taper including race week
						</P>
					</Div>
					{#if peakMiles < data.profile.peakMiles}<P
							class="notice mb-6 flex items-center justify-between gap-4 border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
						>
							The available build reaches {peakMiles} mi/week, below your requested {data.profile
								.peakMiles}. The schedule will not force a late mileage jump.
						</P>{/if}
					<P
						class="notice mb-6 flex items-center justify-between gap-4 border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
					>
						Course climbing averages {number(data.profile.raceGain / data.profile.raceMiles)} ft/mi. Projected
						peak-week gain is {number(peakGain)} ft; targets do not establish race readiness. Review terrain,
						time on feet, fueling, and recovery alongside mileage.
					</P>
					<Div class="table-scroll overflow-x-auto">
						<Table
							class="season-table w-full border-collapse text-left text-[13px] whitespace-nowrap max-[720px]:text-[15px] [&_.is-selected]:bg-yellow-50 [&_.is-selected]:dark:bg-yellow-950 [&_caption]:px-0 [&_caption]:pt-0 [&_caption]:pb-4 [&_caption]:text-left [&_caption]:text-[12px] [&_caption]:text-gray-600 [&_caption]:max-[720px]:text-[14px] [&_caption]:dark:text-gray-400 [&_td]:border-b [&_td]:border-b-gray-200 [&_td]:p-3 [&_td]:tabular-nums [&_td]:dark:border-b-gray-700 [&_td:first-child]:pl-0 [&_th]:border-b [&_th]:border-b-gray-200 [&_th]:p-3 [&_th]:text-[11px] [&_th]:font-normal [&_th]:text-gray-600 [&_th]:max-[720px]:text-[13px] [&_th]:dark:border-b-gray-700 [&_th]:dark:text-gray-400 [&_th:first-child]:pl-0"
						>
							<Caption>
								Weekly targets · race distance is listed separately from training
							</Caption><Thead>
								<Tr>
									<Th>Week</Th><Th>Dates</Th><Th>Focus</Th><Th>Running</Th><Th>Gain</Th><Th>
										Strength
									</Th><Th></Th>
								</Tr>
							</Thead><Tbody>
								{#each weeks as item (item.index)}<Tr
										class={`${selectedWeek === item.index ? 'is-selected' : ''}`}
									>
										<Td>{String(item.index + 1).padStart(2, '0')}</Td><Td>
											{formatDate(item.start)}
										</Td><Td>{item.phase}</Td><Td>
											{item.miles} mi{#if item.phase === 'Race week'}
												+ {number(data.profile.raceMiles)} race{/if}
										</Td><Td>{number(item.gain)} ft</Td><Td>
											{item.sessions.filter((session) => session.kind === 'strength').length} sessions
										</Td><Td>
											<A
												class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
												aria-label={`Open week ${item.index + 1}`}
												href={resolve('/week') + '?week=' + (item.index + 1)}
											>
												View <ChevronRight size={14} />
											</A>
										</Td>
									</Tr>{/each}
							</Tbody>
						</Table>
					</Div>
				{:else if view === 'strength'}
					<A
						href={resolve('/settings#strength-settings-title')}
						class="mb-6 inline-flex min-h-12 items-center text-[13px] text-yellow-900 underline max-[720px]:text-[15px] dark:text-yellow-300"
					>
						Configure circuit rounds, weights, and recovery in Settings
					</A>
					<Div
						class="strength-intro mx-0 mt-0 mb-8 grid grid-cols-[2fr_1fr] gap-12 border-t border-b border-t-gray-200 border-b-gray-200 px-0 py-6 max-[720px]:grid-cols-1 max-[720px]:gap-6 dark:border-t-gray-700 dark:border-b-gray-700 [&_>_div]:border-l [&_>_div]:border-l-gray-200 [&_>_div]:pl-6 max-[720px]:[&_>_div]:border-0 max-[720px]:[&_>_div]:border-solid max-[720px]:[&_>_div]:border-[color:currentColor] max-[720px]:[&_>_div]:p-0 [&_>_div]:dark:border-l-gray-700 [&_>_div_strong]:block [&_>_div_strong]:text-[14px] [&_>_div_strong]:font-medium [&_>_div_strong]:max-[720px]:text-[16px] [&_>_p]:text-[14px] [&_>_p]:leading-[1.8] [&_>_p]:text-gray-600 [&_>_p]:max-[720px]:text-[16px] [&_>_p]:dark:text-gray-400"
					>
						<P>
							For main sessions A and B, warm up for 5–8 minutes with walking, bodyweight squats,
							and unloaded hinges. Use a weight that leaves <Strong>
								2–3 clean reps in reserve
							</Strong>. Rest 90–120 seconds between sets. Support sessions C–G are shorter and
							lighter, with at least four reps in reserve.
						</P>
						<Div>
							<Span
								class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
							>
								Your equipment
							</Span><Strong>
								{data.profile.kettlebells}
							</Strong><A
								class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
								href={resolve('/settings')}
							>
								Edit weights
							</A>
						</Div>
					</Div>
					<Div class="strength-columns grid grid-cols-2 gap-6 max-[1200px]:grid-cols-1">
						{#each strengthWorkouts.filter((workout) => workout.id === 'A' || workout.id === 'B' || weeks.some( (item) => item.sessions.some((session) => session.workout === workout.id) )) as workout (workout.id)}<Section
								class="workout-panel rounded-lg border border-solid border-gray-200 bg-white p-6 max-[480px]:p-5 dark:border-gray-700 dark:bg-gray-900"
							>
								<Div
									class="workout-heading flex items-center gap-4 border-b border-b-gray-200 pb-6 dark:border-b-gray-700 [&_>_span]:text-yellow-900 [&_>_span]:[font:32px_Georgia,_serif] [&_>_span]:dark:text-yellow-300 [&_p]:mt-1 [&_p]:text-[11px] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[13px] [&_p]:dark:text-gray-400"
								>
									<Span>{workout.id}</Span>
									<Div>
										<H2>{workout.name}</H2>
										<P>{workout.subtitle}</P>
									</Div>
								</Div>
								{#each workout.exercises as exercise, index (exercise.name)}<Div
										class="exercise grid grid-cols-[20px_1fr] gap-3 border-b border-b-gray-200 px-0 py-6 dark:border-b-gray-700 [&_p]:mt-2 [&_p]:text-[12px] [&_p]:leading-[1.8] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400 [&:last-child]:border-0 [&:last-child]:border-solid [&:last-child]:border-[color:currentColor] [&:last-child]:pb-0"
									>
										<Span
											class="exercise-index pt-1 text-gray-600 [font:11px_monospace] dark:text-gray-400"
										>
											{String(index + 1).padStart(2, '0')}
										</Span>
										<Div>
											<Div
												class="exercise-heading flex justify-between gap-3 max-[480px]:flex-col max-[480px]:gap-1 [&_h3]:text-[13px] [&_h3]:max-[720px]:text-[15px] [&_strong]:text-[11px] [&_strong]:font-normal [&_strong]:whitespace-nowrap [&_strong]:text-yellow-900 [&_strong]:max-[720px]:text-[13px] [&_strong]:dark:text-yellow-300"
											>
												<H3>{exercise.name}</H3>
												<Strong>{exercise.dose}</Strong>
											</Div>
											<P>{exercise.cue}</P>
										</Div>
									</Div>{/each}
							</Section>{/each}
					</Div>
					<Section
						class="method-panel px-0 py-8 [&_>_p]:text-[12px] [&_>_p]:leading-[1.8] [&_>_p]:text-gray-600 [&_>_p]:max-[720px]:text-[14px] [&_>_p]:dark:text-gray-400"
					>
						<H2>Progress the load, protect the run</H2>
						<Div
							class="method-grid mx-0 my-6 grid grid-cols-3 gap-8 max-[720px]:grid-cols-1 max-[720px]:gap-6 [&_h3]:mb-2 [&_p]:text-[12px] [&_p]:leading-[1.8] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400"
						>
							<Div>
								<H3>Foundation & recovery</H3>
								<P>
									Start with 2 sets. Learn the patterns with a light bell or bodyweight. Recovery
									weeks use 2 lighter sets.
								</P>
							</Div>
							<Div>
								<H3>Build & race-specific</H3>
								<P>
									Main sessions use 3 sets in the build, then 2 during race-specific high mileage.
									Support days use 1–2 light sets. Add load or reps only when recovered and
									controlled; never increase both at once.
								</P>
							</Div>
							<Div>
								<H3>Taper</H3>
								<P>
									Three weeks out: 2 comfortable main sets. Final two weeks: no main weighted
									sessions. Selected support days drop to one light set and stop in the final two
									days of racing.
								</P>
							</Div>
						</Div>
						<P class="muted text-gray-600 dark:text-gray-400">
							Kettlebell weights are recorded for reference; the app does not prescribe a load in
							kilograms. Seven-day strength is an option, not a recommendation for seven hard
							workouts. Log your actual weight and reps in workout notes. Start step-downs
							unweighted and use a stable support.
						</P>
					</Section>
				{:else}
					{#if journal.length === 0}<Section
							class="empty-journal border border-solid border-gray-200 bg-white px-6 py-16 text-center dark:border-gray-700 dark:bg-gray-900 [&_h2]:[font:28px_Georgia,_serif] [&_p]:mx-auto [&_p]:mt-4 [&_p]:mb-6 [&_p]:max-w-110 [&_p]:text-gray-600 [&_p]:dark:text-gray-400 [&_svg]:mx-auto [&_svg]:mt-0 [&_svg]:mb-6 [&_svg]:text-yellow-900 [&_svg]:dark:text-yellow-300"
						>
							<Flag size={32} strokeWidth={1.5} />
							<H2>Your first entry starts with the work</H2>
							<P>
								Log a run or kettlebell session from your weekly plan. Actual mileage, gain, time,
								effort, and notes will live here.
							</P>
							<A
								class="button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
								href={resolve('/week')}
							>
								Open this week
							</A>
						</Section>{:else}<Div class="journal-list ">
							{#each journal as [id, entry] (id)}<Article
									class="journal-entry grid grid-cols-[132px_1fr_auto] gap-6 border-t border-t-gray-200 px-0 py-6 max-[720px]:grid-cols-1 max-[720px]:gap-3 dark:border-t-gray-700 [&_h2]:text-[15px]"
								>
									<Div
										class="journal-date text-[12px] tabular-nums max-[720px]:text-[14px] [&_span]:mt-2 [&_span]:block [&_span]:text-[11px] [&_span]:text-gray-600 max-[720px]:[&_span]:ml-3 max-[720px]:[&_span]:[display:inline] [&_span]:max-[720px]:text-[13px] [&_span]:dark:text-gray-400"
									>
										{formatDate(entry.date, {
											month: 'short',
											day: 'numeric',
											year: 'numeric'
										})}<Span>
											{entry.status === 'skipped'
												? 'Skipped'
												: entry.isNoteOnly
													? 'Personal note'
													: `${entry.minutes} min`}
										</Span>
									</Div>
									<Div>
										<H2>{entry.title}</H2>
										{#if !entry.isNoteOnly && (entry.kind === 'run' || entry.kind === 'race')}<P
												class="journal-totals mt-2 text-[13px] text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300"
											>
												{entry.surface === 'treadmill'
													? 'Treadmill · '
													: entry.surface === 'outdoor'
														? 'Outdoor · '
														: ''}{number(entry.miles)} mi · {number(entry.gain)} ft gain{entry.isGainEstimated
													? ' · estimated ascent'
													: ''}
											</P>{/if}{#if activitySummary(entry, data.heartRateSettings)}<P
												class="mt-2 text-[13px] text-gray-600 dark:text-gray-400"
											>
												{activitySummary(entry, data.heartRateSettings)}
											</P>{/if}{#if entry.notes}<P
												class="journal-notes mt-3 text-[13px] [overflow-wrap:anywhere] whitespace-pre-wrap text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
											>
												{entry.notes}
											</P>{/if}
									</Div>
									<Div class="journal-actions flex items-start gap-4">
										{#if weeks
											.flatMap((item) => item.sessions)
											.find((session) => session.id === id) || entry.activityMode}<Button
												type="button"
												class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
												onclick={() => {
													const session = weeks
														.flatMap((item) => item.sessions)
														.find((item) => item.id === id);
													if (session) openLog(session);
													else if (entry.activityMode)
														openLog({
															id,
															date: entry.date,
															title: entry.title,
															kind: 'run',
															miles: 0,
															gain: 0,
															detail: 'Additional walking session.',
															surface: entry.surface
														});
												}}
											>
												Edit
											</Button>{/if}<Button
											type="button"
											class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
											onclick={() => {
												if (window.confirm('Remove this workout log?')) removeLog(id);
											}}
										>
											Remove
										</Button>
									</Div>
								</Article>{/each}
						</Div>{/if}
				{/if}
			{/if}

			<Section
				class="device-panel mt-12 flex items-center justify-between gap-8 border-t border-b border-t-gray-200 border-b-gray-200 px-0 py-7 max-[1200px]:items-start max-[720px]:flex-col max-[720px]:gap-5 dark:border-t-gray-700 dark:border-b-gray-700 [&_.install-hint]:mt-2 [&_.install-hint]:text-[11px] [&_.install-hint]:max-[720px]:text-[13px] [&_h2]:mb-2 [&_h2]:text-[14px] [&_h2]:max-[720px]:text-[16px] [&_p]:max-w-160 [&_p]:text-[12px] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[14px] [&_p]:dark:text-gray-400"
				aria-labelledby="device-title"
			>
				<Div>
					<H2 id="device-title">Device & backup</H2>
					{#if pwa.updateMessage}<P
							role="status"
							class="mt-2 text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
						>
							{pwa.updateMessage}
						</P>{/if}
					<P>
						{isOfflineReady
							? 'App cached for offline use.'
							: 'Offline caching becomes available after opening a production build online.'} Logs stay
						in this browser. Clearing site data removes them. Export regularly, or import a backup on
						another device.
					</P>
					{#if !isInstalled && !installPrompt}<P class="install-hint ">
							Install from your browser menu. On iPhone: Share → Add to Home Screen. Installation
							needs HTTPS or localhost.
						</P>{/if}
				</Div>
				<Div
					class="backup-actions flex max-w-80 shrink-0 [flex-wrap:wrap] justify-end gap-2 max-[1200px]:max-w-40 max-[720px]:max-w-[none] max-[720px]:justify-start [&_button]:min-h-12 [&_button]:px-3 [&_button]:py-2 [&_button]:text-[11px] [&_button]:max-[720px]:text-[13px]"
				>
					<Button
						type="button"
						class="rounded-md border border-gray-200 bg-white px-3 text-[12px] max-[720px]:text-[14px] dark:border-gray-700 dark:bg-gray-900"
						disabled={pwa.isChecking}
						onclick={() => {
							void checkPwaUpdate(true);
						}}
					>
						{pwa.isChecking ? 'Checking updates…' : 'Check for updates'}
					</Button>
					{#if installPrompt && !isInstalled}<Button
							type="button"
							class="button-primary inline-flex items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
							onclick={() => {
								void install();
							}}
						>
							Install app
						</Button>{/if}<Button
						type="button"
						class="button-secondary inline-flex items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-white px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-900 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-gray-900 dark:text-gray-100 [&:hover]:bg-gray-100 [&:hover]:dark:bg-gray-800"
						onclick={() => download(JSON.stringify(data, null, 2), `ultra-coach-${today}.json`)}
					>
						<ArrowDownToLine size={16} />Export backup
					</Button><Button
						type="button"
						class="button-secondary inline-flex items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-white px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-900 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-gray-900 dark:text-gray-100 [&:hover]:bg-gray-100 [&:hover]:dark:bg-gray-800"
						onclick={() => fileInput?.click()}
					>
						<ArrowUpFromLine size={16} />Import backup
					</Button><Input
						class="visually-hidden absolute h-[1px] w-[1px] overflow-hidden p-0 whitespace-nowrap [clip-path:inset(50%)]"
						type="file"
						accept="application/json,.json"
						bind:element={fileInput}
						onchange={(event) => {
							void importBackup(event);
						}}
						aria-label="Import training backup"
					/>{#if unreadableData}<Button
							type="button"
							class="button-secondary inline-flex items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-white px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-900 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-gray-900 dark:text-gray-100 [&:hover]:bg-gray-100 [&:hover]:dark:bg-gray-800"
							onclick={() => download(unreadableData, 'ultra-coach-recovery.json')}
						>
							Download unreadable data
						</Button><Button
							type="button"
							class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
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
				</Div>
			</Section>
			<Footer
				class="app-footer flex items-start justify-between gap-8 px-0 py-6 text-[11px] text-gray-600 max-[720px]:flex-col max-[720px]:gap-4 max-[720px]:text-[13px] dark:text-gray-400 [&_details]:max-w-130 [&_p]:mt-3 [&_summary]:text-right max-[720px]:[&_summary]:text-left"
			>
				<Span>Train with purpose. Arrive with something left.</Span>
				<TrainingEvidence />
			</Footer>
		</Main>
	</Div>
	<Nav
		class="bottom-appbar fixed top-auto right-0 bottom-0 left-0 z-[20] hidden grid-cols-7 gap-1 border-t border-t-gray-200 bg-white pt-2 pr-[max(8px,_env(safe-area-inset-right))] pb-[calc(8px_+_env(safe-area-inset-bottom))] pl-[max(8px,_env(safe-area-inset-left))] dark:border-t-gray-700 dark:bg-gray-900 [.is-standalone_&]:grid [@media(display-mode:_standalone)]:grid"
		aria-label="App navigation"
	>
		{#each navigationItems as item (item.id)}<A
				class={`appbar-button ${view === item.id && !isSetupOpen ? 'is-active' : ''}` +
					' flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border-0 border-solid border-[color:currentColor] bg-transparent p-1 text-[11px] leading-[16px] font-normal text-gray-600 dark:text-gray-400 [&.is-active]:bg-yellow-50 [&.is-active]:text-yellow-900 [&.is-active]:dark:bg-yellow-950 [&.is-active]:dark:text-yellow-300 [&.is-active:hover]:bg-yellow-50 [&.is-active:hover]:dark:bg-yellow-950 [&:hover]:bg-gray-100 [&:hover]:dark:bg-gray-800'}
				aria-current={view === item.id && !isSetupOpen ? 'page' : undefined}
				href={resolve(item.href)}
			>
				<item.icon size={20} strokeWidth={1.5} /><Span>{item.appLabel}</Span>
			</A>{/each}
		<A
			class={`appbar-button ${isSetupOpen ? 'is-active' : ''}` +
				' flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border-0 border-solid border-[color:currentColor] bg-transparent p-1 text-[11px] leading-[16px] font-normal text-gray-600 dark:text-gray-400 [&.is-active]:bg-yellow-50 [&.is-active]:text-yellow-900 [&.is-active]:dark:bg-yellow-950 [&.is-active]:dark:text-yellow-300 [&.is-active:hover]:bg-yellow-50 [&.is-active:hover]:dark:bg-yellow-950 [&:hover]:bg-gray-100 [&:hover]:dark:bg-gray-800'}
			aria-current={isSetupOpen ? 'page' : undefined}
			href={resolve('/settings')}
		>
			<Settings2 size={20} strokeWidth={1.5} /><Span>Settings</Span>
		</A>
	</Nav>
</Div>
<Dialog
	class="log-dialog m-auto max-h-[calc(100dvh_-_48px)] w-[min(560px,_calc(100%_-_32px))] rounded-xl border border-solid border-gray-200 bg-white p-7 text-gray-900 backdrop:bg-black/55 max-[480px]:px-5 max-[480px]:py-6 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&_>_p]:mb-6 [&_>_p]:text-[12px] [&_>_p]:max-[720px]:text-[14px] max-[480px]:[&_h2]:text-[17px]"
	bind:isVisible={isLogOpen}
	aria-labelledby="log-title"
>
	{#if activeSession}<Div
			class="section-heading mb-6 flex items-center justify-between gap-4 [&_.small-label]:mb-1"
		>
			<Div>
				<Span
					class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
				>
					{formatDate(activeSession.date, { weekday: 'long', month: 'short', day: 'numeric' })}
				</Span>
				<H2 id="log-title">{activeSession.title}</H2>
			</Div>
			<Button
				type="button"
				class="icon-button inline-flex min-w-12 items-center justify-center rounded-md border border-solid border-gray-200 bg-white p-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&:hover:not(:disabled)]:bg-gray-100 [&:hover:not(:disabled)]:dark:bg-gray-800"
				aria-label="Close workout log"
				onclick={() => (isLogOpen = false)}
			>
				<X size={18} />
			</Button>
		</Div>
		<P class="muted text-gray-600 dark:text-gray-400">
			{isNoteOnlyLog
				? 'Edit this personal note. Notes do not add mileage or mark a workout complete.'
				: 'Record what you actually did. Planned totals are not filled in for you.'}
		</P>
		<Form
			onsubmit={(event) => {
				event.preventDefault();
				saveLog('done');
			}}
			class="log-form grid grid-cols-2 gap-5"
		>
			{#if !isNoteOnlyLog && (activeSession.kind === 'run' || activeSession.kind === 'race')}
				<ChoiceTabs
					label="Activity"
					bind:value={actualActivity}
					options={[
						{ value: 'run', title: 'Run' },
						{ value: 'walk', title: 'Walk' },
						{ value: 'ruck', title: 'Ruck' }
					]}
				/>
				{#if actualActivity === 'ruck'}<Div class="col-span-full">
						<NumberInput
							label="Pack weight · lb"
							type="number"
							min="0.1"
							max="300"
							step="0.1"
							increment={5}
							bind:value={actualPackWeight}
							required
						/>
					</Div>{/if}
				<ChoiceTabs
					label="Actual surface"
					bind:value={actualSurface}
					options={[
						{ value: 'outdoor', title: 'Outdoors' },
						{ value: 'treadmill', title: 'Treadmill' }
					]}
					onChange={() => {
						isGainEstimated = false;
					}}
				/>
				{#if actualSurface === 'treadmill'}
					<Div>
						<NumberInput
							label="Average incline · %"
							type="number"
							min="0"
							max="30"
							step="0.1"
							bind:value={actualIncline}
							required
						/>
					</Div>
					<Div class="self-end">
						<Button
							type="button"
							class="rounded-md border border-gray-200 px-3 text-[12px] hover:bg-gray-100 max-[720px]:text-[14px] dark:border-gray-700 hover:dark:bg-gray-800"
							disabled={actualMiles <= 0}
							onclick={() => {
								isGainEstimated = true;
							}}
						>
							Use incline estimate
						</Button>
					</Div>
					<P
						class="col-span-full text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
					>
						Uses your actual belt miles and distance-weighted average incline. {isGainEstimated
							? 'Ascent is marked as estimated and updates with miles/incline.'
							: 'Enter measured ascent, or calculate an estimate after adding distance.'} This does not
						count as downhill exposure.
					</P>
				{/if}
			{/if}
			{#if !isNoteOnlyLog}{#if activeSession.kind === 'run' || activeSession.kind === 'race'}<Div>
						<NumberInput
							label="Actual distance · mi"
							type="number"
							min="0"
							max="200"
							step="0.1"
							bind:value={actualMiles}
							required
						/>
					</Div><Div>
						<NumberInput
							label="Actual elevation gain · ft"
							type="number"
							min="0"
							max="100000"
							step="1"
							bind:value={actualGain}
							oninput={() => {
								isGainEstimated = false;
							}}
							required
						/>
					</Div>{/if}<Div>
					<NumberInput
						label="Duration · minutes"
						type="number"
						min="1"
						max="10000"
						step="1"
						bind:value={actualMinutes}
						required
					/>
				</Div>{/if}{#if !isNoteOnlyLog}<Div class="col-span-full">
					<NumberInput
						label="Average heart rate - bpm (optional)"
						min="30"
						max="250"
						step="1"
						bind:value={actualAverageHeartRate}
						placeholder="Not recorded"
					/>
				</Div><P class="col-span-full text-[13px] text-gray-600 dark:text-gray-400">
					HR load uses duration, average HR, and your resting/max HR. Missing HR data leaves load
					unavailable; you can still save the workout.
				</P><P
					data-testid="session-load-preview"
					class="col-span-full text-[13px] text-gray-600 dark:text-gray-400"
				>
					{liveLoad === null
						? 'HR load unavailable. Add duration and average HR, and set valid resting/max HR in Settings. Average HR must fall between your resting and max HR.'
						: `HR load: ${number(liveLoad)} TRIMP (average-HR estimate).`}
					{actualActivity === 'ruck'
						? 'Rucking trains loaded endurance. HR reflects cardiovascular demand; pack weight and dedicated strength records track different demands.'
						: 'Average-HR estimates can smooth out intervals and underrepresent muscular or downhill stress.'}
					<A
						href="https://www.firstbeat.com/en/science-and-physiology/training-load-and-trimp/"
						target="_blank"
						rel="noreferrer"
						class="underline"
					>
						About HR-based TRIMP
					</A>
				</P>{/if}<Label class="form-wide col-[1_/_-1]">
				Notes<Textarea
					bind:value={notes}
					rows={4}
					maxlength={4000}
					placeholder={activeSession.kind === 'strength'
						? 'Bell weight, sets, reps, and how the legs felt…'
						: 'Trail, fueling, sleep, soreness, and what to change…'}
				/>
			</Label>{#if logError}<P
					class="error form-wide col-[1_/_-1] text-[13px] text-red-700 max-[720px]:text-[15px] dark:text-red-400"
					role="alert"
				>
					{logError}
				</P>{/if}
			<Div
				class="dialog-actions form-wide col-[1_/_-1] mt-2 flex items-center justify-between gap-4"
			>
				<Button
					type="button"
					class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
					disabled={isNoteOnlyLog}
					onclick={() => saveLog('skipped')}
				>
					Mark skipped
				</Button><Button
					type="submit"
					class="button-primary inline-flex items-center justify-center gap-2 rounded-md border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
				>
					Save workout <Check size={16} />
				</Button>
			</Div>
		</Form>{/if}
</Dialog>

<Dialog
	bind:isVisible={isPreviewOpen}
	aria-labelledby="exercise-preview-title"
	class="exercise-preview m-auto max-h-[calc(100dvh_-_32px)] w-[min(640px,_calc(100%_-_24px))] overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 text-gray-900 backdrop:bg-black/55 max-[480px]:p-4 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
>
	{#if previewSession}<StrengthPreview
			session={previewSession}
			rounds={(previewSession.workout
				? strengthPreferences[previewSession.workout]?.rounds
				: undefined) ??
				previewSession.sets ??
				2}
			onClose={() => {
				isPreviewOpen = false;
			}}
			onStart={() => {
				isPreviewOpen = false;
				if (previewSession) startGuided(previewSession);
			}}
		/>{/if}
</Dialog>

<Dialog
	class="guide-dialog fixed inset-0 m-0 h-dvh max-h-dvh w-screen max-w-none overflow-hidden border-0 bg-white p-0 text-gray-900 backdrop:bg-black/55 min-[1024px]:m-auto min-[1024px]:h-[min(800px,calc(100dvh_-_64px))] min-[1024px]:w-[min(1024px,calc(100vw_-_64px))] min-[1024px]:rounded-xl min-[1024px]:border min-[1024px]:border-gray-200 dark:bg-gray-900 dark:text-gray-100 dark:min-[1024px]:border-gray-700"
	bind:isVisible={isGuideOpen}
	bind:element={guideElement}
	aria-labelledby="guide-title"
>
	{#if data.guidedDraft}<GuidedWorkout
			draft={data.guidedDraft}
			{storageIssue}
			isLogged={isGuideLogged}
			onChange={changeGuide}
			onClose={closeGuide}
			onReview={reviewGuide}
		/>{/if}
</Dialog>

<Dialog
	bind:isVisible={isGuideChoiceOpen}
	aria-labelledby="guide-choice-title"
	class="fixed inset-0 m-auto max-h-[calc(100dvh_-_32px)] w-[min(480px,_calc(100%_-_24px))] overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 text-gray-900 backdrop:bg-black/55 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
>
	<H2 id="guide-choice-title">Resume your saved workout?</H2>
	<P class="my-5 text-[14px] leading-relaxed max-[720px]:text-[16px]">
		You have saved progress for <Strong>{data.guidedDraft?.session.title}</Strong> on {data
			.guidedDraft?.session.date}. Resume it, or discard that progress to start {pendingGuideSession?.title}.
		Your journal logs will be kept.
	</P>
	<Div class="flex flex-col gap-3">
		<Button
			type="button"
			class="rounded-md bg-yellow-400 px-4 font-medium text-gray-950"
			onclick={() => {
				isGuideChoiceOpen = false;
				if (data.guidedDraft) startGuided(data.guidedDraft.session);
			}}
		>
			Resume saved workout
		</Button>
		<Button
			type="button"
			class="rounded-md border border-gray-200 px-4 dark:border-gray-700"
			onclick={() => {
				if (!pendingGuideSession) return;
				changeGuide(createGuide(pendingGuideSession, Date.now(), strengthPreferences));
				isGuideChoiceOpen = false;
				isGuideOpen = true;
			}}
		>
			Discard saved progress & start new
		</Button>
		<Button
			type="button"
			class="underline"
			onclick={() => {
				isGuideChoiceOpen = false;
			}}
		>
			Cancel
		</Button>
	</Div>
</Dialog>
