<script lang="ts">
	import { page } from '$app/state';
	import { account, storeTraining, watchTraining } from '#lib/state/account.svelte.js';
	import { raceList, selectRace } from '#lib/training/races.js';
	import SetupWizard from '#lib/components/SetupWizard/SetupWizard.svelte';
	import RaceLibrary from '#lib/components/RaceLibrary/RaceLibrary.svelte';
	import AccountSettings from '#lib/components/AccountSettings/AccountSettings.svelte';
	import TrainingPrompt from '#lib/components/TrainingPrompt/TrainingPrompt.svelte';
	import RoutineOutline from '#lib/components/RoutineOutline/RoutineOutline.svelte';
	import {
		addWorkout as addWorkoutToData,
		prepareWorkout,
		removeFromDay,
		recordedSession
	} from '#lib/training/added-workouts.js';
	import WorkoutCreator from '#lib/components/WorkoutCreator/WorkoutCreator.svelte';
	import FitDetails from '#lib/components/FitDetails/FitDetails.svelte';
	import ActivityImport from '#lib/components/ActivityImport/ActivityImport.svelte';
	import WeeklyPlanTargets from '#lib/components/WeeklyPlanTargets/WeeklyPlanTargets.svelte';
	import { withPlanLoad } from '#lib/training/plan-load.js';
	import { installation, type InstallPrompt } from '#lib/state/installation.svelte.js';
	import SettingsIndex from '#lib/components/SettingsIndex/SettingsIndex.svelte';
	import TrainingSettings from '#lib/components/TrainingSettings/TrainingSettings.svelte';
	import DeviceSettings from '#lib/components/DeviceSettings/DeviceSettings.svelte';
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
		sessionLoadDetails,
		type TrainingLoadGoals,
		type HeartRateSettings as HeartRateProfile
	} from '#lib/training/training-load.js';
	import Dashboard from '#lib/components/Dashboard/Dashboard.svelte';
	import {
		planTemplate,
		planRoutineId,
		routineLabel,
		routineSession,
		type Routine
	} from '#lib/training/routines.js';
	import RoutineLibrary from '#lib/components/RoutineLibrary/RoutineLibrary.svelte';
	import GuidedWorkout from '#lib/components/GuidedWorkout/GuidedWorkout.svelte';
	import WorkoutArt from '#lib/components/WorkoutArt/WorkoutArt.svelte';
	import WeekSession from '#lib/components/WeekSession/WeekSession.svelte';
	import StrengthPreview from '#lib/components/StrengthPreview/StrengthPreview.svelte';
	import StrengthSettings from '#lib/components/StrengthSettings/StrengthSettings.svelte';
	import { exerciseDose } from '#lib/training/strength.js';
	import {
		rememberedSettings,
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
		Svg,
		Path,
		Details,
		Summary,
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
		Label,
		Main,
		Nav,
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
		CalendarDays,
		CalendarRange,
		House,
		Plus,
		BookOpen,
		ChartNoAxesCombined,
		Check,
		ChevronLeft,
		ChevronRight,
		Dumbbell,
		Flag,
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

	type View = 'dashboard' | 'day' | 'week' | 'season' | 'strength' | 'journal' | 'settings';
	type SettingsSection =
		'setup' | 'races' | 'account' | 'training' | 'heart-rate' | 'strength' | 'device';
	let { view = 'dashboard', settingsSection }: { view?: View; settingsSection?: SettingsSection } =
		$props();
	const settingsTitle = $derived(
		settingsSection
			? {
					setup: 'Guided setup',
					races: 'My races',
					account: 'Account & sync',
					training: 'Training settings',
					'heart-rate': 'Heart rate settings',
					strength: 'Strength settings',
					device: 'Device settings'
				}[settingsSection]
			: 'Settings'
	);
	const pageTitle = $derived(
		{
			dashboard: 'Dashboard',
			day: 'Day',
			week: 'This week',
			season: 'The full build',
			strength: 'Kettlebell strength',
			journal: 'Training journal',
			settings: settingsTitle
		}[view] + ' · Ultra Coach'
	);
	const navigationItems = [
		{ id: 'dashboard', href: '/', label: 'Dashboard', appLabel: 'Home', icon: House },
		{ id: 'day', href: '/day', label: 'Day', appLabel: 'Day', icon: CalendarDays },
		{ id: 'week', href: '/week', label: 'This week', appLabel: 'Week', icon: CalendarRange },
		{
			id: 'season',
			href: '/build',
			label: 'The full build',
			appLabel: 'Build',
			icon: ChartNoAxesCombined
		},
		{
			id: 'strength',
			href: '/strength',
			label: 'Kettlebell strength',
			appLabel: 'Strength',
			icon: Dumbbell
		},
		{
			id: 'journal',
			href: '/journal',
			label: 'Training journal',
			appLabel: 'Journal',
			icon: BookOpen
		},
		{ id: 'settings', href: '/settings', label: 'Settings', appLabel: 'Settings', icon: Settings2 }
	] as const;

	let data = $state<TrainingData>({
		version: 1,
		profile: defaultProfile('2026-12-09'),
		entries: {}
	});
	let isReady = $state(false);
	let storageIssue = $state('');
	let isPreviewing = $state(false);
	const isWelcome = $derived(
		view === 'dashboard' &&
			!data.profile.isConfirmed &&
			!data.otherRaces?.length &&
			!isPreviewing &&
			!storageIssue
	);
	let draft = $state<Profile>({ ...defaultProfile('2026-12-09') });
	const strengthPreferences = $derived(rememberedSettings(data.strengthSettings, data.entries));
	let today = $state('2026-12-09');
	let selectedWeek = $state(0);
	const isSetupOpen = $derived(view === 'settings');

	let isOnline = $state(true);
	const isOfflineReady = $derived(pwa.isOfflineReady);
	const isInstalled = $derived(installation.isInstalled);
	let isStandalone = $state(false);
	const isUpdateReady = $derived(pwa.isUpdateReady);

	let message = $state('');
	let confirmation = $state('');
	$effect(() => {
		if (!confirmation) return;
		const timeout = window.setTimeout(() => {
			confirmation = '';
		}, 3600);
		return () => window.clearTimeout(timeout);
	});

	let setupError = $state('');
	let unreadableData = $state('');
	const installPrompt = $derived(installation.prompt);

	let isActivityImportBusy = $state(false);
	let isLogOpen = $state(false);
	let isCreatorOpen = $state(false);
	let creatorDate = $state('');
	const addWorkout = (date: string) => {
		creatorDate = date;
		isCreatorOpen = true;
	};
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
		sessionLoadDetails(
			{
				status: 'done',
				minutes: actualMinutes,
				averageHeartRate: actualAverageHeartRate,
				importedActivity: activeSession
					? data.entries[activeSession.id]?.importedActivity
					: undefined,
				heartRateReference:
					data.heartRateSettings ??
					(activeSession ? data.entries[activeSession.id]?.heartRateReference : undefined)
			},
			data.heartRateSettings
		)
	);
	let actualIncline = $state<number | undefined>(0);
	let isGainEstimated = $state(false);
	$effect(() => {
		if (!isGainEstimated || actualIncline === undefined) return;
		const saved = activeSession && data.entries[activeSession.id];
		// A variable-grade FIT estimate is more precise than its displayed average.
		actualGain =
			saved?.isGainEstimated &&
			saved.miles === actualMiles &&
			saved.treadmillIncline === actualIncline
				? saved.gain
				: treadmillGain(actualMiles, actualIncline);
	});
	$effect(() => {
		pwa.isUpdateBlocked =
			settingsSection === 'setup' ||
			isLogOpen ||
			isCreatorOpen ||
			isGuideOpen ||
			isPreviewOpen ||
			isActivityImportBusy ||
			isGuideChoiceOpen ||
			(isSetupOpen &&
				settingsSection === 'training' &&
				JSON.stringify(draft) !== JSON.stringify(data.profile)) ||
			Boolean(storageIssue) ||
			Boolean(unreadableData);
	});
	onDestroy(() => {
		pwa.isUpdateBlocked = false;
	});

	const weeks = $derived(
		withPlanLoad(
			buildPlan(data.profile),
			data.profile,
			strengthPreferences,
			data.trainingLoadGoals,
			data.routines
		)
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
	const historyDate = $derived(
		view === 'journal' && isReady ? page.url.searchParams.get('date') : null
	);
	const journal = $derived(
		Object.entries(data.entries)
			.filter(([, entry]) => !historyDate || entry.date === historyDate)
			.sort(([, a], [, b]) => b.date.localeCompare(a.date))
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
	const currentWeek = $derived(currentWeekIndex(data.profile));
	const persist = (next: TrainingData) => {
		data = next;
		try {
			if (unreadableData) throw new Error('Recovery required.');
			storeTraining(next);
			storageIssue = '';
		} catch {
			storageIssue =
				'Changes are only in memory. Device storage is unavailable or needs recovery. Export a backup before closing.';
		}
	};

	onMount(() => {
		if (isSetupOpen && !settingsSection) {
			const legacy = {
				'#plan-settings': '/settings/training',
				'#settings-title': '/settings/training',
				'#heart-rate-title': '/settings/heart-rate',
				'#strength-settings-title': '/settings/strength',
				'#device-title': '/settings/device'
			} as const;
			const target = legacy[window.location.hash as keyof typeof legacy];
			if (target) void goto(resolve(target), { replaceState: true });
		}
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
		isReady = true;
		const stopSync = watchTraining(
			(incoming) => {
				data = incoming;
				draft = { ...incoming.profile };
				selectedWeek = currentWeekIndex(incoming.profile);
			},
			() =>
				!pwa.isUpdateBlocked &&
				!unreadableData &&
				!storageIssue &&
				(!isSetupOpen || settingsSection === 'account' || !settingsSection),
			settingsSection === 'account'
		);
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
			installation.prompt = event as InstallPrompt;
		};
		const installed = () => {
			installation.isInstalled = true;
			installation.prompt = null;
		};
		window.addEventListener('beforeinstallprompt', captureInstall);
		window.addEventListener('appinstalled', installed);
		const displayMode = window.matchMedia('(display-mode: standalone)');
		const updateDisplayMode = () => {
			isStandalone =
				displayMode.matches ||
				(navigator as Navigator & { standalone?: boolean }).standalone === true;
			if (isStandalone) installation.isInstalled = true;
		};
		updateDisplayMode();
		displayMode.addEventListener('change', updateDisplayMode);
		const updateToday = () => {
			today = dateKey(new Date());
		};
		window.addEventListener('focus', updateToday);
		const dayTimer = window.setInterval(updateToday, 60_000);
		return () => {
			stopSync();
			window.removeEventListener('focus', updateToday);
			window.clearInterval(dayTimer);
			window.removeEventListener('online', updateOnline);
			window.removeEventListener('offline', updateOnline);
			window.removeEventListener('beforeinstallprompt', captureInstall);
			window.removeEventListener('appinstalled', installed);
			displayMode.removeEventListener('change', updateDisplayMode);
		};
	});

	const usePlan = (next: TrainingData) => {
		persist(next);
		draft = { ...next.profile };
		selectedWeek = currentWeekIndex(next.profile);
		if (!storageIssue) void goto(resolve('/'));
	};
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
		actualActivity = entry?.activityMode ?? session.activityMode ?? 'run';
		actualPackWeight = entry?.packWeightLb ?? 0;
		actualAverageHeartRate = entry?.averageHeartRate;
		actualIncline = entry?.treadmillIncline ?? (entry?.importedActivity ? undefined : 0);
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
			detail: 'Additional workout.',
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
				actualIncline !== undefined &&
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
			...(data.entries[activeSession.id]?.importedActivity
				? { importedActivity: data.entries[activeSession.id].importedActivity }
				: {}),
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
						...(actualSurface === 'treadmill' && actualIncline !== undefined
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
		confirmation = storageIssue
			? ''
			: status === 'done'
				? 'Workout logged on this device.'
				: 'Workout marked skipped. No catch-up mileage added.';
	};
	const prepareExtra = (session: Session) => {
		const prepared = prepareWorkout(data, session);
		isCreatorOpen = false;
		return prepared;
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
		confirmation = storageIssue ? '' : 'Log removed.';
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
					`Replace all plans and logs${account.link ? ' on this device and your synced account' : ' on this device'} with ${Object.keys(next.entries).length} entries from this backup?`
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
			installation.prompt = null;
		} catch {
			message = 'Use your browser’s install menu, or Share → Add to Home Screen on iPhone.';
		}
	};
	const applyUpdate = applyPwaUpdate;

	const sheet =
		'm-auto w-[min(560px,100%)] max-w-full max-h-[calc(100dvh-48px)] scroll-py-24 overflow-y-auto rounded-3xl border-0 bg-white px-5 py-5 text-gray-900 shadow-2xl backdrop:bg-black/40 max-sm:mb-0 max-sm:max-h-[calc(100dvh-1rem-env(safe-area-inset-top))] max-sm:rounded-b-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 dark:bg-gray-900 dark:text-gray-100';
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

{#snippet addButton()}<Button
		type="button"
		class="flex min-w-12 shrink-0 items-center justify-center gap-2 rounded-full bg-yellow-400 font-semibold text-gray-950 hover:bg-yellow-300 sm:px-5"
		aria-label="Add workout"
		onclick={() => addWorkout(today)}
	>
		<Plus size={22} aria-hidden="true" /><Span class="max-sm:hidden">Add workout</Span>
	</Button>{/snippet}
{#snippet brand()}
	<A
		href={resolve('/')}
		aria-label="Ultra Coach home"
		class="wordmark inline-flex shrink-0 items-center gap-2 font-display text-[21px] leading-none tracking-normal uppercase sm:text-2xl"
	>
		<Svg aria-hidden="true" viewBox="0 0 44 34" width="40" height="32" fill="currentColor">
			<Path d="M0 31 18 3l5 8L10 31Z M14 31 30 6l14 25H33l-4-8-5 8Z" />
			<Path class="fill-yellow-400" d="M0 31 18 3l5 8L10 31Z" />
		</Svg>
		<Span class="-skew-x-6">Ultra Coach</Span>
	</A>
{/snippet}
<Div
	class={`app-shell grid min-h-dvh grid-cols-[240px_minmax(0,1fr)] max-[960px]:grid-cols-1 max-[960px]:pb-[calc(76px+env(safe-area-inset-bottom))] [&.is-standalone]:grid-cols-1 [&.is-standalone]:pb-[calc(76px+env(safe-area-inset-bottom))] ${isStandalone ? 'is-standalone' : ''}`}
>
	<Aside
		class="sidebar sticky top-0 flex h-dvh flex-col overflow-y-auto border-r border-gray-200/70 bg-white px-4 py-7 max-[960px]:hidden dark:border-gray-800 dark:bg-gray-900 [.is-standalone_&]:hidden"
	>
		<Div class="px-3">{@render brand()}</Div>
		<Nav aria-label="Training views" class="mt-10 flex flex-1 flex-col gap-1">
			{#each navigationItems as item (item.id)}
				<A
					class={`nav-button relative flex min-h-12 items-center gap-3 rounded-2xl px-4 text-[15px] transition-colors ${item.id === 'settings' ? 'mt-auto' : ''} ${view === item.id ? 'is-active bg-yellow-50 font-bold text-gray-950 after:absolute after:right-4 after:h-4 after:w-1 after:-skew-x-12 after:bg-yellow-400 dark:bg-yellow-950 dark:text-yellow-300' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'}`}
					aria-current={view === item.id ? 'page' : undefined}
					href={resolve(item.href)}
				>
					<item.icon
						size={20}
						strokeWidth={view === item.id ? 2.4 : 1.8}
						aria-hidden="true"
					/>{item.label}
				</A>
			{/each}
		</Nav>
		{#if data.profile.isConfirmed || isPreviewing}<A
				href={resolve('/build')}
				class="mt-4 rounded-2xl bg-gray-950 bg-[url(/contours.svg)] bg-cover p-4 text-[13px] text-gray-200 hover:bg-gray-800"
			>
				<Span class="flex items-center gap-2 font-bold text-yellow-400">
					<Flag size={16} />{daysToRace > 0
						? `${daysToRace} days to go`
						: daysToRace === 0
							? 'Race day'
							: 'Race passed'}
				</Span>
				<Span class="mt-2 block wrap-anywhere">{data.profile.raceName}</Span>
				{formatDate(data.profile.raceDate, { month: 'short', day: 'numeric', year: 'numeric' })}
			</A>{/if}
	</Aside>
	<Div class="workspace min-w-0 px-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
		<Header
			class="topbar mx-auto flex max-w-320 items-center justify-between gap-3 px-4 pt-[calc(12px+env(safe-area-inset-top))] max-[375px]:gap-1.5 sm:px-7 lg:px-10 lg:pt-6"
		>
			<Div class="hidden max-[960px]:block [.is-standalone_&]:block">{@render brand()}</Div>
			<Span
				class="text-sm text-gray-600 max-[960px]:hidden dark:text-gray-400 [.is-standalone_&]:hidden"
			>
				{formatDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
			</Span>
			<Span
				class="connection ml-auto flex items-center gap-2 text-[12px] text-gray-600 max-[370px]:max-w-16 max-[370px]:leading-tight dark:text-gray-400"
			>
				{#if !isOnline}<WifiOff size={16} /> Offline{#if isOfflineReady}
						· ready{/if}
				{:else}<Span
						class={`size-1.5 rounded-full ${isOfflineReady ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-gray-500'}`}
					></Span>{isOfflineReady ? 'Available offline' : 'On this device'}{/if}
			</Span>
			{#if view === 'dashboard' && !isWelcome}{@render addButton()}{/if}
		</Header>
		<Main
			id="main"
			class="main-content mx-auto max-w-320 px-4 pt-4 sm:px-7 lg:px-10 lg:pt-5"
			tabindex={-1}
		>
			{#if account.link && settingsSection !== 'account' && (account.error || account.isConflict || account.isWaiting || account.link.isDirty)}
				<A
					href={resolve('/settings/account')}
					class="mb-3 flex min-h-12 items-center justify-between rounded-2xl bg-yellow-100 px-4 text-sm font-semibold text-yellow-950 dark:bg-yellow-950 dark:text-yellow-100"
				>
					{account.isConflict
						? 'Two copies changed. Review sync.'
						: account.error
							? 'Sync paused. Check account.'
							: account.isWaiting
								? 'New account data available'
								: 'Saved locally · Sync pending'}<ChevronRight size={16} />
				</A>
			{/if}
			{#if data.guidedDraft && !isGuideOpen}<Section
					class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-yellow-50 p-4 text-[13px] max-[720px]:text-[15px] dark:bg-yellow-950"
					aria-label="Saved guided session"
				>
					<Span>Saved strength session: <Strong>{data.guidedDraft.session.title}</Strong></Span><Div
						class="flex flex-wrap gap-3"
					>
						<Button
							type="button"
							class="rounded-xl bg-yellow-400 px-3 text-sm font-semibold text-gray-950"
							onclick={() => {
								if (data.guidedDraft) startGuided(data.guidedDraft.session);
							}}
						>
							Resume guided workout
						</Button><Button
							type="button"
							class="text-sm font-medium"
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
					class="notice warning mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-l-[3px] border-solid border-gray-200 border-l-yellow-400 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:border-l-yellow-400 dark:bg-gray-800"
					role="alert"
				>
					{storageIssue}<A class="shrink-0 underline" href={resolve('/settings/device')}>
						Device & backup
					</A>
					{#if !unreadableData}<Button
							type="button"
							class="shrink-0 rounded-xl border border-gray-300 px-3 dark:border-gray-600"
							onclick={() => download(JSON.stringify(data, null, 2), `ultra-coach-${today}.json`)}
						>
							Export current data
						</Button>{/if}
				</Div>{/if}
			{#if isUpdateReady}<Div
					class="notice sticky top-20 z-10 mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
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
			{#if confirmation}<Div
					role="status"
					class="pointer-events-none fixed inset-x-4 top-[calc(12px+env(safe-area-inset-top))] z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-gray-950 px-5 py-3 text-sm font-medium text-white shadow-lg dark:bg-gray-100 dark:text-gray-950"
				>
					<Check size={17} class="text-emerald-500" aria-hidden="true" />{confirmation}
				</Div>{/if}
			{#if message}<Div
					class="notice mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
					role="status"
				>
					<Span>{message}</Span><Button
						type="button"
						class="icon-button inline-flex min-w-12 items-center justify-center rounded-xl border border-solid border-gray-200 bg-white p-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 [&:hover:not(:disabled)]:bg-gray-100 [&:hover:not(:disabled)]:dark:bg-gray-800"
						aria-label="Dismiss message"
						onclick={() => {
							message = '';
						}}
					>
						<X size={16} />
					</Button>
				</Div>{/if}
			{#if isSetupOpen}
				{#if settingsSection}<A
						href={resolve('/settings')}
						class="mb-2 inline-flex min-h-12 items-center gap-1 text-[15px] font-semibold text-gray-600 dark:text-gray-400"
					>
						<ChevronLeft size={18} />All settings
					</A>{/if}
				{#if settingsSection === 'setup'}
					{#if isReady}
						{@const templateId = page.url.searchParams.get('template')}
						{@const template = raceList(data).find((r) => r.id === templateId)}
						{#if templateId && !template}<P>That race is unavailable on this device.</P>
						{:else}{#key page.url.search}<SetupWizard
									{data}
									{today}
									{template}
									isNew={!!template || page.url.searchParams.has('new')}
									onFinish={usePlan}
								/>{/key}{/if}
					{/if}
				{:else if settingsSection === 'races'}<RaceLibrary
						{data}
						{today}
						onSelect={(id: string) => usePlan(selectRace(data, id))}
					/>
				{:else if settingsSection === 'account'}{#if isReady}<AccountSettings
							{data}
							isOnboarding={page.url.searchParams.has('onboard') && !data.profile.isConfirmed}
							isBlocked={!!unreadableData || !!storageIssue}
						/>{/if}
				{:else if settingsSection === 'training'}<TrainingSettings
						bind:profile={draft}
						error={setupError}
						onSave={saveProfile}
					/>
				{:else if settingsSection === 'heart-rate'}
					<HeartRateSettings
						settings={data.heartRateSettings}
						onChange={(heartRateSettings: HeartRateProfile | undefined) =>
							persist({ ...data, heartRateSettings })}
					/>
				{:else if settingsSection === 'strength'}<StrengthSettings
						routines={data.routines ?? []}
						settings={strengthPreferences}
						onChange={(strengthSettings: StrengthPreferences) =>
							persist({ ...data, strengthSettings })}
					/>
				{:else if settingsSection === 'device'}{#if !unreadableData}<TrainingPrompt
							{data}
							{weeks}
							{today}
						/>{/if}<DeviceSettings
						{isOfflineReady}
						{isInstalled}
						isInstallAvailable={Boolean(installPrompt)}
						isChecking={pwa.isChecking}
						updateMessage={pwa.updateMessage}
						{unreadableData}
						onCheck={() => {
							void checkPwaUpdate(true);
						}}
						onInstall={() => {
							void install();
						}}
						onExport={() => download(JSON.stringify(data, null, 2), `ultra-coach-${today}.json`)}
						onImport={(event: Event) => {
							void importBackup(event);
						}}
						onRecoveryDownload={() => download(unreadableData, 'ultra-coach-recovery.json')}
						onClearUnreadable={() => {
							if (
								window.confirm(
									'Have you downloaded a recovery copy? Clear the unreadable data and save the current plan?'
								)
							) {
								unreadableData = '';
								persist(data);
							}
						}}
					/>
				{:else}<SettingsIndex />{/if}
			{/if}
			{#if week && view !== 'settings'}
				{#if view === 'dashboard'}<H1 class="sr-only">Training dashboard</H1>{:else}<Div
						class="page-heading mb-4 flex items-center justify-between gap-3 sm:mb-6"
					>
						<Div class="min-w-0">
							<Span
								class="eyebrow mb-1 block text-[13px] font-medium text-gray-600 dark:text-gray-400"
							>
								{number(data.profile.raceMiles)} miles · {number(data.profile.raceGain)} ft · {formatDate(
									data.profile.raceDate
								)}
							</Span>
							<H1
								class="font-display text-[clamp(1.75rem,8vw,2.75rem)] leading-tight font-normal tracking-normal uppercase"
							>
								{view === 'day'
									? 'Daily training'
									: view === 'week'
										? 'This week'
										: view === 'season'
											? 'Training plan'
											: view === 'strength'
												? 'Kettlebell strength'
												: 'Training journal'}
							</H1>
						</Div>
						{#if view !== 'day'}{@render addButton()}{/if}
					</Div>
				{/if}{#if !data.profile.isConfirmed && view !== 'dashboard'}
					<A
						class="provisional mb-4 flex min-h-12 items-center justify-between gap-2 rounded-2xl bg-yellow-100/75 px-4 py-2 text-[14px] text-yellow-950 dark:bg-yellow-950 dark:text-yellow-100"
						href={resolve('/settings/training')}
					>
						<Span>
							Sample plan<Span class="hidden sm:inline">
								· Confirm your race date and current training to personalize your targets.
							</Span>
						</Span><Strong class="inline-flex items-center gap-1 whitespace-nowrap">
							Set my baseline <ChevronRight size={16} />
						</Strong>
					</A>
				{/if}
				{#if view === 'week'}
					<Section
						aria-label="Weekly plan targets"
						class="mb-5 rounded-[22px] bg-gray-950 bg-[url(/contours.svg)] bg-cover p-4 text-white sm:p-5 dark:bg-gray-900 [&_:focus-visible]:outline-yellow-300"
					>
						<Div
							class="week-selector flex items-center justify-between gap-2 text-center sm:justify-center sm:gap-6"
						>
							<Button
								type="button"
								class="flex w-12 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
								aria-label="Previous week"
								disabled={selectedWeek === 0}
								onclick={() => selectedWeek--}
							>
								<ChevronLeft size={20} />
							</Button>
							<Div aria-live="polite">
								<H2 class="text-[21px] font-bold tracking-tight">
									Week {String(selectedWeek + 1).padStart(2, '0')}
									<Span class="text-[14px] font-medium text-gray-300">
										/ {weeks.length}
									</Span>
								</H2><Span class="text-[14px] text-gray-300">
									{formatDate(week.start)} – {formatDate(addDays(week.start, 6))}
								</Span>
							</Div>
							<Button
								type="button"
								class="flex w-12 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
								aria-label="Next week"
								disabled={selectedWeek >= weeks.length - 1}
								onclick={() => selectedWeek++}
							>
								<ChevronRight size={20} />
							</Button>
						</Div>
						<Div
							class="weekly-stats mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-white/15 py-3 sm:grid-cols-4"
						>
							{#each [{ label: 'Mileage', target: week.miles, unit: 'mi', actual: number(actualWeekMiles) + ' mi logged' }, { label: 'Climbing', target: week.gain, unit: 'ft', actual: number(actualWeekGain) + ' ft logged' }, { label: 'Strength', target: week.sessions.filter((session) => session.kind === 'strength').length, unit: 'sessions', actual: completedStrength + ' completed' }, { label: 'Training load', target: week.plannedLoad ?? 0, unit: 'TRIMP', actual: week.loadGoalSource === 'override' ? 'Saved target' : 'Estimated target' }] as item (item.label)}
								<Div>
									<Span class="block text-[13px] font-medium text-gray-300">
										{item.label}
									</Span>
									<Strong
										class="my-0.5 block font-display text-[28px] leading-tight font-normal text-yellow-400 sm:text-[34px]"
									>
										{number(item.target)}
										<Small class="font-sans text-[13px] font-semibold tracking-normal text-white">
											{item.unit}
										</Small>
									</Strong>
									<Span class="text-[13px] text-gray-300">{item.actual}</Span>
								</Div>
							{/each}
						</Div>
						<Div class="mt-3 flex items-center justify-between gap-2 text-[14px]">
							<Strong>{week.phase}</Strong><Span>{doneSessions} / {totalSessions} workouts</Span>
						</Div>
						<Progress
							class="bg-white/20 [&::-webkit-progress-bar]:bg-transparent"
							value={doneSessions}
							max={Math.max(1, totalSessions)}
							aria-label="Weekly workouts completed"
						/>
						<Div
							class="mt-1 -mb-2 flex flex-wrap items-center justify-between gap-2 text-sm font-medium"
						>
							<A class="inline-flex min-h-12 items-center gap-1" href="#chart-title">
								Mileage chart <ChevronRight size={15} />
							</A>
							{#if selectedWeek !== currentWeek}
								<Button type="button" onclick={() => (selectedWeek = currentWeek)}>
									Current week
								</Button>
							{:else if week.sessions.some((session) => session.date === today)}
								<A class="inline-flex min-h-12 items-center gap-1" href="#today-session">
									Jump to today <ChevronRight size={15} />
								</A>
							{/if}
						</Div>
					</Section>
				{/if}
				{#if view === 'season'}
					<Nav
						aria-label="Plan sections"
						class="sticky top-[max(.25rem,env(safe-area-inset-top))] z-10 mb-4 flex gap-1 rounded-2xl bg-gray-100/95 p-1 text-sm font-semibold shadow-sm backdrop-blur-xl max-[370px]:text-[13px] dark:bg-gray-800/95 [&_a]:flex [&_a]:min-h-12 [&_a]:flex-1 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-xl [&_a:hover]:bg-white dark:[&_a:hover]:bg-gray-700"
					>
						<A href={resolve('/build#chart-title')}>Mileage</A><A
							href={resolve('/build#progress-title')}
						>
							Progress
						</A><A href={resolve('/build#training-load-title')}>HR load</A><A
							href={resolve('/build#all-weeks')}
						>
							All weeks
						</A>
					</Nav>
					<WeeklyPlanTargets {week} /><BuildChart {weeks} bind:selectedWeek />
				{/if}
				{#if view === 'season'}<TrainingLoad
						{weeks}
						entries={data.entries}
						{today}
						settings={data.heartRateSettings}
						goals={data.trainingLoadGoals}
						onGoalsChange={(trainingLoadGoals: TrainingLoadGoals) =>
							persist({ ...data, trainingLoadGoals })}
					/><ProgressChart
						{weeks}
						entries={data.entries}
						{today}
						settings={data.heartRateSettings}
					/>{/if}
				{#if isWelcome}
					{#if isReady}
						<Section
							class="mx-auto max-w-lg overflow-hidden rounded-[26px] bg-white shadow-sm dark:bg-gray-900"
						>
							<Div class="space-y-3 bg-gray-950 bg-[url(/contours.svg)] bg-cover p-6 text-white">
								<Span class="inline-flex items-center gap-2 text-sm font-bold text-yellow-400">
									<Flag size={18} />Welcome to Ultra Coach
								</Span>
								<H2 class="font-display text-4xl uppercase">Your first race plan</H2>
								<P>
									{account.link
										? 'Continue setup with your linked account.'
										: 'Where would you like to save your training?'}
								</P>
							</Div>
							<Div class="space-y-4 p-5">
								{#if !account.link}
									<A
										href={resolve('/settings/account?onboard=1')}
										class="flex min-h-12 items-center justify-between rounded-2xl bg-yellow-400 px-5 font-bold text-gray-950"
									>
										Create an online account<ChevronRight size={18} />
									</A>
									<P class="text-sm text-gray-600 dark:text-gray-300">
										Sign up or sign in to sync across devices when online accounts are available.
									</P>
								{/if}
								<A
									href={resolve('/settings/setup')}
									class="flex min-h-12 items-center justify-between rounded-2xl bg-gray-100 px-5 font-semibold dark:bg-gray-800"
								>
									{account.link ? 'Continue race setup' : 'Use a local account'}<ChevronRight
										size={18}
									/>
								</A>
								{#if !account.link}<P class="text-sm text-gray-600 dark:text-gray-300">
										Save in this browser. You can switch to sync later. Closing all private windows
										clears private training data.
									</P>{/if}
								<Button class="w-full text-sm underline" onclick={() => (isPreviewing = true)}>
									Explore sample plan
								</Button>
							</Div>
						</Section>
					{/if}
				{:else if view === 'dashboard'}
					<Div class="mb-3 flex flex-wrap items-center justify-between gap-2">
						{#if !data.profile.isConfirmed}
							<A
								class="inline-flex min-h-12 items-center gap-2 rounded-full bg-yellow-400 px-4 font-semibold text-gray-950"
								href={resolve('/settings/setup')}
							>
								Get started<ChevronRight size={16} />
							</A>
							<A
								class="inline-flex min-h-12 items-center px-2 text-sm font-semibold"
								href={resolve('/settings/account')}
							>
								Account & sync
							</A>
						{:else}
							<A
								class="inline-flex min-h-12 items-center gap-1 text-sm font-semibold"
								href={resolve('/settings/races')}
							>
								My races · {1 + (data.otherRaces?.length ?? 0)}<ChevronRight size={16} />
							</A>
							<A
								class="inline-flex min-h-12 items-center text-sm font-medium"
								href={resolve('/settings/setup')}
							>
								Guided setup
							</A>
						{/if}
					</Div><Dashboard
						addedWorkouts={data.addedWorkouts}
						profile={data.profile}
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
								class="section-heading schedule-heading mb-3 flex items-center justify-between gap-2 [&_span]:text-sm [&_span]:text-gray-600 dark:[&_span]:text-gray-400"
							>
								<H2 id="schedule-title" class="flex items-center gap-2 text-[21px] font-bold">
									<Span class="h-5 w-1.5 -skew-x-12 bg-yellow-400"></Span>Schedule
								</H2>
								<Span>
									{week.sessions.filter((session) => session.kind === 'run').length} runs · {week.sessions.filter(
										(session) => session.kind === 'strength'
									).length} lifts
								</Span>
							</Div>
							<Div class="schedule space-y-3">
								{#each Array.from(new Set(week.sessions.map((session) => session.date))) as date (date)}
									<Div
										id={date === today ? 'today-session' : undefined}
										class={`day-row ${date === today ? 'is-today' : ''}` +
											' flex gap-4 rounded-[20px] bg-white p-4 ring-1 ring-gray-900/5 max-[480px]:gap-3 max-[480px]:px-3 dark:bg-gray-900 dark:ring-white/5 [&.is-today]:ring-2 [&.is-today]:ring-yellow-400'}
									>
										<Div
											class="day-date flex w-10 shrink-0 flex-col items-center gap-1 text-[13px] text-gray-600 dark:text-gray-400 [&_strong]:w-9 [&_strong]:rounded-full [&_strong]:text-center [&_strong]:font-display [&_strong]:text-[22px] [&_strong]:leading-9 [&_strong]:font-normal [.is-today_&_strong]:bg-yellow-400 [.is-today_&_strong]:text-gray-950"
										>
											<Span>{formatDate(date, { weekday: 'short' })}</Span><Strong>
												{formatDate(date, { day: 'numeric' })}
											</Strong>{#if date === today}<Small>Today</Small>{/if}
										</Div>
										<Div class="day-sessions min-w-0 [flex:1]">
											{#each [...week.sessions, ...Object.values(data.addedWorkouts ?? {})].filter((session) => session.date === date) as session (session.id)}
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
								class="intent-note rounded-2xl bg-yellow-50 p-5 dark:bg-yellow-950 [&_h2]:mb-2 [&_p]:text-sm"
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
					<Div class="mt-5">
						<BuildChart {weeks} bind:selectedWeek /><TreadmillGuide profile={data.profile} />
					</Div>{:else if view === 'day'}<DayPlan
						{strengthPreferences}
						addedWorkouts={data.addedWorkouts}
						{weeks}
						{today}
						entries={data.entries}
						onLog={openLog}
						onGuide={startGuided}
						onAddWalk={addWalk}
						onAddWorkout={addWorkout}
						onRemove={(id: string) => persist(removeFromDay(data, id))}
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
							class="notice mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
						>
							The available build reaches {peakMiles} mi/week, below your requested {data.profile
								.peakMiles}. The schedule will not force a late mileage jump.
						</P>{/if}
					<P
						class="notice mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-solid border-gray-200 bg-gray-100 px-4 py-3 text-[13px] max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-800"
					>
						Course climbing averages {number(data.profile.raceGain / data.profile.raceMiles)} ft/mi. Projected
						peak-week gain is {number(peakGain)} ft; targets do not establish race readiness. Review terrain,
						time on feet, fueling, and recovery alongside mileage.
					</P>
					<Div
						id="all-weeks"
						class="table-scroll scroll-mt-[calc(4rem+env(safe-area-inset-top))] overflow-x-auto rounded-[22px] bg-white p-4 dark:bg-gray-900"
					>
						<Table
							class="season-table w-full border-collapse text-left text-sm tabular-nums max-[1140px]:block [&_.is-selected]:bg-yellow-50 dark:[&_.is-selected]:bg-yellow-950 max-[1140px]:[&_tbody]:block min-[1141px]:[&_td]:p-2 [&_th]:p-2 [&_th]:text-[13px] [&_th]:font-medium [&_th]:text-gray-600 dark:[&_th]:text-gray-400 max-[1140px]:[&_thead]:sr-only"
						>
							<Caption
								class="pb-4 text-left text-sm text-gray-600 max-[1140px]:block dark:text-gray-400"
							>
								Weekly targets · Race distance is listed separately.
							</Caption><Thead>
								<Tr>
									<Th>Week</Th><Th>Dates</Th><Th>Focus</Th><Th>Running</Th><Th>Gain</Th><Th>
										Strength
									</Th><Th>HR load</Th><Th></Th>
								</Tr>
							</Thead><Tbody>
								{#each weeks as item (item.index)}<Tr
										class={`border-t border-gray-100 max-[1140px]:grid max-[1140px]:grid-cols-[minmax(5rem,0.9fr)_minmax(0,1.1fr)_auto] max-[1140px]:gap-x-2 max-[1140px]:gap-y-1 max-[1140px]:px-2 max-[1140px]:py-3 max-[1140px]:text-sm dark:border-gray-800 ${selectedWeek === item.index ? 'is-selected' : ''}`}
									>
										<Td class="font-semibold max-[1140px]:text-base">
											<Span class="mr-1 min-[1141px]:hidden">Week</Span>{String(
												item.index + 1
											).padStart(2, '0')}
										</Td><Td
											class="max-[1140px]:self-center max-[1140px]:text-gray-600 max-[1140px]:dark:text-gray-400"
										>
											{formatDate(item.start)}
										</Td><Td
											class="max-[1140px]:col-span-2 max-[1140px]:row-start-2 max-[1140px]:text-gray-600 max-[1140px]:dark:text-gray-400"
										>
											{item.phase}
										</Td><Td
											class="max-[1140px]:col-start-1 max-[1140px]:row-start-3 max-[1140px]:font-semibold"
										>
											{item.miles} mi{#if item.phase === 'Race week'}
												+ {number(data.profile.raceMiles)} race{/if}
										</Td><Td class="max-[1140px]:col-span-2 max-[1140px]:row-start-3">
											{number(item.gain)} ft
										</Td><Td class="max-[1140px]:col-start-1 max-[1140px]:row-start-4">
											{item.sessions.filter((session) => session.kind === 'strength').length} sessions
										</Td><Td class="max-[1140px]:col-span-2 max-[1140px]:row-start-4">
											{number(item.plannedLoad ?? 0)} TRIMP
										</Td><Td
											class="max-[1140px]:col-start-3 max-[1140px]:row-span-2 max-[1140px]:row-start-1"
										>
											<A
												class="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl bg-gray-100 px-3 font-medium dark:bg-gray-800"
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
					<RoutineLibrary
						{sheet}
						{today}
						routines={data.routines ?? []}
						onSave={(routines: Routine[]) => persist({ ...data, routines })}
						onStart={(session: Session) => startGuided(prepareExtra(session))}
					>
						{#snippet plans(open: (routine: Routine) => void)}
							<A
								href={resolve('/settings/strength')}
								class="mb-3 flex min-h-12 items-center gap-1 rounded-[22px] bg-gray-950 bg-[url(/contours.svg)] bg-cover px-5 py-3 font-bold text-white dark:bg-gray-900"
							>
								<Div class="min-w-0 flex-1">
									<P class="mb-1 text-[13px] font-medium text-gray-300">
										Reps, time, weight &amp; rest
									</P><Span class="inline-flex items-center gap-1 text-lg text-yellow-400">
										Circuit settings <ChevronRight size={20} />
									</Span>
								</Div><WorkoutArt kind="strength" class="h-22 w-22" />
							</A>
							<Details
								class="strength-intro mb-4 space-y-2 rounded-2xl bg-white p-4 text-sm leading-relaxed dark:bg-gray-900"
							>
								<Summary class="text-base font-semibold">
									Warm-up, effort &amp; equipment
								</Summary><P>
									For main sessions A and B, warm up for 5–8 minutes with walking, bodyweight
									squats, and unloaded hinges. Use a weight that leaves <Strong>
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
										href={resolve('/settings/training')}
									>
										Edit weights
									</A>
								</Div>
							</Details>
							<Div class="strength-columns grid grid-cols-2 gap-6 max-[1200px]:grid-cols-1">
								{#each strengthWorkouts as workout (workout.id)}
									{@const saved = data.routines?.find((r) => r.id === planRoutineId(workout.id))}
									<Section
										class="workout-panel rounded-[22px] bg-white p-5 ring-1 ring-gray-900/5 dark:bg-gray-900 dark:ring-white/5"
									>
										<Div
											class="workout-heading flex items-center gap-3 border-b border-gray-200 pb-4 dark:border-gray-700 [&_p]:text-sm [&_p]:text-gray-600 dark:[&_p]:text-gray-400"
										>
											<Span
												class="flex size-11 shrink-0 -skew-x-6 items-center justify-center rounded-lg bg-yellow-400 font-display text-2xl text-gray-950"
											>
												{workout.id}
											</Span>
											<Div>
												<H2 class="wrap-anywhere">{saved?.name ?? workout.name}</H2>
												<P>{saved ? routineLabel(saved) : workout.subtitle}</P>
											</Div>
										</Div>
										<Div class="flex flex-wrap gap-2 pt-3">
											<Button
												class="rounded-full bg-yellow-400 px-4 font-semibold text-gray-950"
												aria-label={'Edit workout ' + workout.id}
												onclick={() =>
													open(
														saved ??
															planTemplate(
																workout,
																strengthPreferences,
																week.sessions.find((s) => s.workout === workout.id)?.sets ?? 2
															)
													)}
											>
												Edit workout
											</Button>
											{#if saved}
												<Button
													class="rounded-full bg-gray-100 px-4 dark:bg-gray-800"
													onclick={() => startGuided(prepareExtra(routineSession(saved, today)))}
												>
													Start workout
												</Button>
												<Button
													class="px-2 underline"
													onclick={() => {
														if (
															window.confirm(
																'Restore the original routine and its previous settings?'
															)
														)
															persist({
																...data,
																routines: data.routines?.filter((r) => r.id !== saved.id)
															});
													}}
												>
													Restore original
												</Button>
											{/if}
										</Div>
										{#if saved}<RoutineOutline routine={saved} />{:else}
											{#each workout.exercises as exercise, index (exercise.name)}<Div
													class="exercise grid grid-cols-[20px_1fr] gap-2 border-b border-gray-100 py-4 last:border-0 last:pb-0 dark:border-gray-800 [&_p]:mt-1 [&_p]:text-sm [&_p]:text-gray-600 dark:[&_p]:text-gray-400"
												>
													<Span
														class="exercise-index pt-0.5 font-display text-sm text-gray-600 dark:text-gray-400"
													>
														{String(index + 1).padStart(2, '0')}
													</Span>
													<Div>
														<Div
															class="exercise-heading flex justify-between gap-3 max-[480px]:flex-col max-[480px]:gap-1 [&_h3]:text-base [&_strong]:text-sm [&_strong]:font-semibold [&_strong]:whitespace-nowrap [&_strong]:text-yellow-900 [&_strong]:max-[720px]:text-[13px] [&_strong]:dark:text-yellow-300"
														>
															<H3>{exercise.name}</H3>
															<Strong>
																{exerciseDose(exercise, strengthPreferences[workout.id]?.targets)}
															</Strong>
														</Div>
														<P>{exercise.cue}</P>
													</Div>
												</Div>{/each}
										{/if}
									</Section>{/each}
							</Div>
						{/snippet}
					</RoutineLibrary><Section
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
					{#if historyDate}
						<Div class="mb-4 flex flex-wrap items-center justify-between gap-2">
							<H2>{historyDate}</H2>
							<A
								class="inline-flex min-h-12 items-center px-3 font-semibold underline"
								href={resolve('/journal')}
							>
								Show all entries
							</A>
						</Div>
					{:else}
						<ActivityImport
							{data}
							{weeks}
							onImport={persist}
							onBusyChange={(isBusy: boolean) => {
								isActivityImportBusy = isBusy;
							}}
						/>
						{#if !unreadableData}<TrainingPrompt
								{data}
								{weeks}
								{today}
							/>{/if}{/if}{#if journal.length === 0}<Section
							class="empty-journal rounded-[22px] bg-white p-7 text-center dark:bg-gray-900 [&_h2]:mb-2 [&_p]:mx-auto [&_p]:mb-5 [&_p]:max-w-sm [&_p]:text-[15px] [&_p]:text-gray-600 dark:[&_p]:text-gray-400 [&_svg]:mx-auto [&_svg]:mb-3"
						>
							<WorkoutArt kind="run" class="mx-auto mb-4 h-22 w-38" />
							<H2>No workouts yet</H2><P>
								Log a planned workout, add your own or import an activity from COROS.
							</P><A
								class="button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
								href={resolve('/week')}
							>
								Open this week
							</A>
						</Section>{:else}<Div class="journal-list ">
							{#each journal as [id, entry] (id)}<Article
									class="journal-entry mb-3 grid min-w-0 grid-cols-[114px_minmax(0,1fr)_auto] gap-4 rounded-[20px] bg-white p-5 wrap-anywhere ring-1 ring-gray-900/5 max-[780px]:grid-cols-1 max-[780px]:gap-2 dark:bg-gray-900 dark:ring-white/5"
								>
									<Div
										class="journal-date flex flex-wrap gap-2 text-sm text-gray-600 tabular-nums min-[781px]:flex-col dark:text-gray-400"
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
											</P>{/if}{#if entry.importedActivity}<P
												class="mt-2 text-[13px] text-gray-600 dark:text-gray-400"
											>
												Imported FIT / {entry.importedActivity.fileName}
											</P>{#key entry.importedActivity.checksum}<FitDetails
													source={entry.importedActivity}
												/>{/key}{/if}{#if entry.notes}<P
												class="journal-notes mt-3 text-[13px] [overflow-wrap:anywhere] whitespace-pre-wrap text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
											>
												{entry.notes}
											</P>{/if}
									</Div>
									<Div
										class="journal-actions flex items-start gap-2 [&_button]:rounded-xl [&_button]:bg-gray-100 [&_button]:px-4 [&_button]:text-sm dark:[&_button]:bg-gray-800 [&_button:last-child]:text-red-700 dark:[&_button:last-child]:text-red-400"
									>
										{#if weeks
											.flatMap((item) => item.sessions)
											.find((session) => session.id === id) || data.addedWorkouts?.[id] || id.includes('-activity-') || entry.activityMode || entry.importedActivity}<Button
												type="button"
												class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
												onclick={() => {
													const session =
														weeks.flatMap((item) => item.sessions).find((item) => item.id === id) ??
														data.addedWorkouts?.[id];
													if (session) openLog(session);
													else if (
														id.includes('-activity-') ||
														entry.activityMode ||
														entry.importedActivity
													)
														openLog(recordedSession(id, entry));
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

			<Footer
				class="app-footer mt-5 border-t border-gray-200 py-5 text-[14px] text-gray-600 dark:border-gray-700 dark:text-gray-400 [&_p]:mt-3 [&_summary]:py-2"
			>
				<TrainingEvidence />
			</Footer>
		</Main>
	</Div>

	<Nav
		aria-label={isStandalone ? 'App navigation' : 'Mobile navigation'}
		class="bottom-appbar fixed inset-x-0 bottom-0 z-20 hidden grid-cols-7 border-t border-gray-200/75 bg-white/95 px-[max(4px,env(safe-area-inset-left))] pt-1.5 pr-[max(4px,env(safe-area-inset-right))] pb-[calc(6px+env(safe-area-inset-bottom))] shadow-[0_-3px_22px_#00000006] backdrop-blur-xl max-[960px]:grid dark:border-gray-700/60 dark:bg-gray-900/95 [.is-standalone_&]:grid"
	>
		{#each navigationItems as item (item.id)}
			<A
				class={`appbar-button flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] leading-4 transition-colors max-[350px]:text-[10px] ${view === item.id ? 'is-active font-semibold text-gray-950 dark:text-yellow-300' : 'font-medium text-gray-600 dark:text-gray-400'}`}
				aria-label={isStandalone ? item.appLabel : item.label}
				aria-current={view === item.id ? 'page' : undefined}
				href={resolve(item.href)}
			>
				<Span
					class={`flex h-7 w-11 items-center justify-center rounded-full ${view === item.id ? 'bg-yellow-400 text-gray-950' : ''}`}
				>
					<item.icon aria-hidden="true" size={21} strokeWidth={view === item.id ? 2.3 : 1.8} />
				</Span>{item.appLabel}
			</A>
		{/each}
	</Nav>
</Div>
<Dialog bind:isVisible={isCreatorOpen} aria-labelledby="create-workout-title" class={sheet}>
	{#if isCreatorOpen}<WorkoutCreator
			date={creatorDate}
			onClose={() => (isCreatorOpen = false)}
			{data}
			{weeks}
			onImport={(next: TrainingData) => {
				persist(next);
				isCreatorOpen = false;
				confirmation = storageIssue ? '' : 'FIT activity imported.';
			}}
			onAdd={(session: Session) => {
				persist(addWorkoutToData(data, session));
				isCreatorOpen = false;
				void goto(resolve(`/day?date=${session.date}`));
			}}
			onLog={(session: Session) => openLog(prepareExtra(session))}
			onGuide={(session: Session) => startGuided(prepareExtra(session))}
		/>{/if}
</Dialog>
<Dialog
	class={`log-dialog ${sheet} [&:has(.fit-import>details[open])_.log-form]:hidden`}
	bind:isVisible={isLogOpen}
	aria-labelledby="log-title"
>
	{#if activeSession}<Div
			class="section-heading sticky -top-5 z-10 -mx-1 -mt-5 mb-3 flex items-center justify-between gap-3 bg-white/95 px-1 py-3 backdrop-blur-lg dark:bg-gray-900/95 [&_.small-label]:mb-0"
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
				class="flex min-w-12 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
				aria-label="Close workout log"
				onclick={() => (isLogOpen = false)}
			>
				<X size={18} />
			</Button>
		</Div>
		{#if isNoteOnlyLog}<P class="mb-4 text-sm text-gray-600 dark:text-gray-400">
				Personal notes don’t affect mileage or workout status.
			</P>{/if}
		{#if activeSession.kind === 'strength' && (activeSession.workout || activeSession.routine) && !isNoteOnlyLog}
			<Div class="mb-5 flex flex-wrap gap-3">
				<Button
					type="button"
					class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
					onclick={() => {
						previewSession = activeSession;
						isLogOpen = false;
						isPreviewOpen = true;
					}}
				>
					View exercises
				</Button>
				<Button
					type="button"
					class="rounded-xl bg-yellow-400 px-4 text-gray-950"
					onclick={() => {
						if (activeSession) {
							isLogOpen = false;
							startGuided(activeSession);
						}
					}}
				>
					Start guided workout
				</Button>
			</Div>
		{/if}
		{#if isLogOpen && !isNoteOnlyLog && activeSession.kind !== 'rest'}
			{@const source = data.entries[activeSession.id]?.importedActivity}
			{#if source}{#key source.checksum}<FitDetails {source} />{/key}{/if}
			{#key activeSession.id}
				<ActivityImport
					{data}
					{weeks}
					target={activeSession}
					onImport={(next: TrainingData) => {
						persist(next);
						isLogOpen = false;
						confirmation = storageIssue ? '' : 'FIT activity imported.';
					}}
				/>
			{/key}
		{/if}

		<Form
			onsubmit={(event) => {
				event.preventDefault();
				saveLog('done');
			}}
			class="log-form grid grid-cols-2 gap-4 max-[480px]:[&>div]:col-span-full"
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
			{/if}
			{#if !isNoteOnlyLog}{#if activeSession.kind === 'run' || activeSession.kind === 'race'}<Div>
						<NumberInput
							label="Actual distance · mi"
							type="number"
							min="0"
							max="200"
							step={data.entries[activeSession.id]?.importedActivity ? '0.001' : '0.1'}
							increment={0.1}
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
					</Div>{#if actualSurface === 'treadmill'}
						<Div>
							<NumberInput
								label="Average incline · %"
								type="number"
								min="0"
								max="30"
								step={data.entries[activeSession.id]?.importedActivity ? '0.01' : '0.1'}
								increment={0.1}
								bind:value={actualIncline}
								placeholder="Not exported"
								required={!data.entries[activeSession.id]?.importedActivity}
							/>
						</Div>
						<Div class="self-end">
							<Button
								type="button"
								class="w-full rounded-xl border border-gray-200 px-3 text-[14px] hover:bg-gray-100 max-[720px]:text-[14px] dark:border-gray-700 hover:dark:bg-gray-800"
								disabled={actualMiles <= 0 || actualIncline === undefined}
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
							{isGainEstimated
								? 'Estimated ascent updates with distance and average incline.'
								: 'Enter measured gain or estimate it from distance and average incline.'}
						</P>
					{/if}{/if}<Div>
					<NumberInput
						label="Duration · minutes"
						type="number"
						min="0.01"
						max="10000"
						step="0.01"
						increment={1}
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
				</Div>
				<P
					data-testid="session-load-preview"
					class="col-span-full rounded-xl bg-gray-100 p-3 text-[14px] dark:bg-gray-800"
					aria-live="polite"
				>
					{liveLoad === null
						? 'HR load unavailable. Add duration, average HR and your heart-rate settings to calculate it.'
						: `HR load: ${number(liveLoad.load)} TRIMP (${liveLoad.method}).`}
				</P>
				<Details class="col-span-full text-sm text-gray-600 dark:text-gray-400">
					<Summary class="py-2 font-medium">How load is calculated</Summary>
					<P>
						We use FIT samples when available, otherwise duration and average HR. Your average
						should fall between your resting and maximum HR. You can save without HR.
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
					</P>
				</Details>{/if}<Label class="form-wide col-[1_/_-1]">
				Notes<Textarea
					bind:value={notes}
					rows={2}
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
				class="dialog-actions form-wide sticky -bottom-4 z-10 col-span-full -mx-1 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-white/95 px-1 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-lg dark:border-gray-800 dark:bg-gray-900/95"
			>
				<Button
					type="button"
					class="text-sm font-medium"
					disabled={isNoteOnlyLog}
					onclick={() => saveLog('skipped')}
				>
					Mark skipped
				</Button><Button
					type="submit"
					class="button-primary inline-flex items-center justify-center gap-2 rounded-xl border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
				>
					Save workout <Check size={16} />
				</Button>
			</Div>
		</Form>{/if}
</Dialog>

<Dialog
	bind:isVisible={isPreviewOpen}
	aria-labelledby="exercise-preview-title"
	class={`exercise-preview ${sheet}`}
>
	{#if previewSession}<StrengthPreview
			session={previewSession}
			targets={previewSession.workout
				? strengthPreferences[previewSession.workout]?.targets
				: undefined}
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
			class="rounded-xl bg-yellow-400 px-4 font-semibold text-gray-950"
			onclick={() => {
				isGuideChoiceOpen = false;
				if (data.guidedDraft) startGuided(data.guidedDraft.session);
			}}
		>
			Resume saved workout
		</Button>
		<Button
			type="button"
			class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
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
