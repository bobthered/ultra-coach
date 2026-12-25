import {
	isRoundEmom,
	leaves,
	routineSequence,
	sessionWorkout,
	isRoutineSession
} from './routines.ts';
import {
	exerciseDose,
	exerciseFormat,
	isExerciseTargets,
	strengthWorkouts,
	type ExerciseTargets
} from './strength.ts';
export { exerciseFormat } from './strength.ts';
import type { Entry, Session, TrainingData } from './training.ts';
import {
	isWeights,
	rememberedSettings,
	configuredStrengthSession,
	workoutSettings,
	type WorkoutSettings,
	type StrengthSettings
} from './strength-settings.ts';

export type GuideStep = {
	key: string;
	weightKey: string;
	group?: string;
	groupRest?: number;
	exercise: string;
	dose: string;
	cue: string;
	set: number;
	side: 'both' | 'left' | 'right';
	mode: 'reps' | 'time';
	target: number;
	maximum: number;
};
export type GuidedSet = Pick<GuideStep, 'key' | 'exercise' | 'set' | 'side' | 'mode' | 'target'> & {
	actual: number;
	isSkipped: boolean;
	isTargetCustom?: boolean;
	completedAt: string;
	weight?: number;
	weightUnit?: 'kg' | 'lb';
};
export type GuidedSummary = {
	elapsedMs?: number;
	restSeconds?: number;
	exerciseRestSeconds?: number;
	rounds?: number;
	workout: string;
	startedAt: string;
	finishedAt: string;
	records: GuidedSet[];
};
export type GuidedDraft = {
	elapsedMs?: number;
	resumedAt?: number | null;
	finishedAt?: string;
	format?: 'circuit' | 'sets' | 'emom';
	roundsOverride?: number;
	version: 1;
	session: Session;
	step: number;
	phase: 'setup' | 'work' | 'rest' | 'review';
	status: 'ready' | 'running' | 'paused';
	reps: number;
	remainingMs: number;
	deadline: number | null;
	restSeconds: number;
	exerciseRestSeconds?: number;
	weightUnit?: 'kg' | 'lb';
	weights?: Record<string, number>;
	targets?: ExerciseTargets;
	records: GuidedSet[];
	startedAt: string;
};

export const exerciseSlug = (name: string) =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
export const guideSteps = (
	session: Session,
	format: NonNullable<GuidedDraft['format']> = 'circuit',
	targets?: ExerciseTargets
): GuideStep[] => {
	const workout = sessionWorkout(session);
	if (!workout) return [];
	const sequence = session.routine
		? routineSequence(session.routine)
		: workout.exercises.map((_, index) => ({ index, group: '', rest: undefined }));
	const steps = sequence.flatMap(({ index, group, rest }, position) => {
		const exercise = workout.exercises[index];
		const dose = exerciseDose(exercise, targets);
		const format = exerciseFormat(dose);
		return Array.from({ length: session.sets ?? 2 }, (_, set) =>
			(format.isPerSide ? (['left', 'right'] as const) : (['both'] as const)).map((side) => ({
				weightKey: session.routine ? String(index) : exercise.name,
				...(group ? { group } : {}),
				...(!isRoundEmom(session.routine) &&
				rest !== undefined &&
				side !== 'left' &&
				(position < sequence.length - 1 || set + 1 < (session.sets ?? 2))
					? { groupRest: rest }
					: {}),
				key: `${session.workout ?? 'custom'}-${position}-${set + 1}-${side}`,
				exercise: exercise.name,
				dose,
				cue: exercise.cue,
				set: set + 1,
				side,
				mode: format.mode,
				target: format.target,
				maximum: format.maximum
			}))
		).flat();
	});
	return format === 'sets' ? steps : steps.sort((a, b) => a.set - b.set);
};
export const createGuide = (
	session: Session,
	now = Date.now(),
	settings?: StrengthSettings
): GuidedDraft => {
	const routine = session.routine;
	const configuration: WorkoutSettings = routine
		? {
				weightUnit: routine.weightUnit,
				rounds: routine.rounds,
				restSetSeconds: routine.restSeconds,
				restExerciseSeconds: routine.exerciseRestSeconds,
				weights: Object.fromEntries(
					leaves(routine.movements).flatMap((m, i) =>
						m.weight === undefined ? [] : [[i, m.weight]]
					)
				)
			}
		: workoutSettings(settings, session.workout!);
	session = configuredStrengthSession(session, settings);
	const steps = guideSteps(session, 'circuit', configuration.targets);
	if (session.kind !== 'strength' || !steps.length)
		throw new Error('This session has no strength exercises.');
	return {
		format: routine?.format ?? 'circuit',
		elapsedMs: 0,
		resumedAt: null,
		...(configuration.rounds === undefined ? {} : { roundsOverride: configuration.rounds }),
		version: 1,
		session: { ...session },
		step: 0,
		phase: 'setup',
		status: 'ready',
		reps: 0,
		remainingMs: steps[0].mode === 'time' ? steps[0].target * 1000 : 0,
		deadline: null,
		restSeconds: configuration.restSetSeconds,
		exerciseRestSeconds: configuration.restExerciseSeconds,
		weightUnit: configuration.weightUnit,
		weights: { ...configuration.weights },
		...(routine ? {} : { targets: { ...configuration.targets } }),
		records: [],
		startedAt: new Date(now).toISOString()
	};
};
// Apply newer routine targets during preparation. Never rewrite a workout in progress.
export const refreshGuideRounds = (
	draft: GuidedDraft,
	session: Session,
	settings: StrengthSettings
): GuidedDraft => {
	const setting = session.workout ? settings[session.workout] : undefined;
	if (
		draft.phase !== 'setup' ||
		draft.session.routine ||
		draft.records.length ||
		draft.session.id !== session.id ||
		!setting?.updatedAt ||
		Date.parse(setting.updatedAt) <= Date.parse(draft.startedAt)
	)
		return draft;
	const configured = configuredStrengthSession(session, settings);
	return {
		...draft,
		session: { ...draft.session, sets: configured.sets, detail: configured.detail },
		roundsOverride: setting.rounds,
		targets: { ...draft.targets, ...setting.targets },
		startedAt: setting.updatedAt
	};
};

export const guideRemaining = (draft: GuidedDraft, now = Date.now()) =>
	draft.status === 'running' && draft.deadline !== null
		? Math.max(0, draft.deadline - now)
		: draft.remainingMs;

export const changeGuideTarget = (
	draft: GuidedDraft,
	exercise: string,
	target: number,
	now = Date.now()
): GuidedDraft => {
	if (!isExerciseTargets({ [exercise]: target }, draft.session.workout ?? '')) return draft;
	const targets = { ...draft.targets, [exercise]: target };
	if (draft.phase === 'setup') return { ...draft, targets };
	const step = guideSteps(draft.session, draft.format ?? 'sets', draft.targets)[draft.step];
	if (draft.phase !== 'work' || step?.exercise !== exercise) return draft;
	if (step.mode === 'reps') return { ...draft, targets };
	// Retain timer progress even if the target changes while running or paused.
	const elapsedMs = step.target * 1000 - guideRemaining(draft, now);
	const remainingMs = Math.max(0, target * 1000 - elapsedMs);
	return {
		...draft,
		targets,
		remainingMs,
		deadline: draft.status === 'running' ? now + remainingMs : null
	};
};
export const startGuideTimer = (draft: GuidedDraft, now = Date.now()): GuidedDraft => ({
	...draft,
	status: 'running',
	deadline: draft.remainingMs > 0 ? now + draft.remainingMs : null
});
export const pauseGuideTimer = (draft: GuidedDraft, now = Date.now()): GuidedDraft => ({
	...draft,
	remainingMs: guideRemaining(draft, now),
	deadline: null,
	status: 'paused'
});
export const guideElapsed = (draft: GuidedDraft, now = Date.now()) => {
	const end =
		draft.finishedAt ?? (draft.phase === 'review' ? draft.records.at(-1)?.completedAt : undefined);
	const until = end ? Date.parse(end) : now;
	return draft.elapsedMs === undefined
		? Math.max(0, until - Date.parse(draft.startedAt))
		: draft.elapsedMs + (draft.resumedAt == null ? 0 : Math.max(0, until - draft.resumedAt));
};
export const elapsedClock = (elapsedMs: number) => {
	const seconds = Math.floor(elapsedMs / 1000);
	return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
		.map((value) => String(value).padStart(2, '0'))
		.join(':');
};
export const pauseGuideWorkout = (input: GuidedDraft, now = Date.now()): GuidedDraft => {
	const draft = advanceEmom(input, now);
	return {
		...(draft.status === 'running' ? pauseGuideTimer(draft, now) : draft),
		elapsedMs: guideElapsed(draft, now),
		resumedAt: null
	};
};
export const resumeGuideWorkout = (draft: GuidedDraft, now = Date.now()): GuidedDraft =>
	draft.phase === 'review' || draft.phase === 'setup'
		? draft
		: draft.format === 'emom' && draft.status === 'paused'
			? startGuideTimer({ ...draft, resumedAt: now }, now)
			: { ...draft, elapsedMs: guideElapsed(draft, now), resumedAt: now };
export const beginGuide = (draft: GuidedDraft, now = Date.now()): GuidedDraft => {
	if (draft.phase !== 'setup') return draft;
	return {
		...nextGuideSet(draft, now),
		startedAt: new Date(now).toISOString(),
		elapsedMs: 0,
		resumedAt: now
	};
};
export const nextGuideSet = (draft: GuidedDraft, now = Date.now()): GuidedDraft => {
	if (draft.format === 'emom')
		return {
			...draft,
			phase: 'work',
			status: 'running',
			deadline: now + 60000,
			remainingMs: 60000
		};
	const step = guideSteps(draft.session, draft.format ?? 'sets', draft.targets)[draft.step];
	return {
		...draft,
		phase: step ? 'work' : 'review',
		status: 'ready',
		reps: 0,
		deadline: null,
		remainingMs: step?.mode === 'time' ? step.target * 1000 : 0
	};
};
export const completeGuideSet = (
	draft: GuidedDraft,
	now = Date.now(),
	isSkipped = false
): GuidedDraft => {
	const steps = guideSteps(draft.session, draft.format ?? 'sets', draft.targets);
	const step = steps[draft.step];
	if (!step || draft.phase !== 'work') throw new Error('No active set.');
	const isWholeRound = isRoundEmom(draft.session.routine);
	const interval = isWholeRound ? steps.filter((item) => item.set === step.set) : [step];
	const records = interval.map((step): GuidedSet => {
		const actual = !isSkipped
			? step.target
			: isWholeRound || step.mode === 'reps'
				? 0
				: Math.max(
						0,
						Math.floor(
							(draft.format === 'emom' ? 60 : step.target) - guideRemaining(draft, now) / 1000
						)
					);
		const { key, exercise, set, side, mode, target } = step;
		return {
			key,
			exercise,
			set,
			side,
			mode,
			target,
			...(draft.targets?.[exercise] !== undefined ? { isTargetCustom: true } : {}),
			actual,
			isSkipped,
			completedAt: new Date(now).toISOString(),
			...(draft.weights?.[step.weightKey] !== undefined
				? { weight: draft.weights[step.weightKey], weightUnit: draft.weightUnit ?? 'kg' }
				: {})
		};
	});
	const next = {
		...draft,
		step: draft.step + records.length,
		records: [...draft.records, ...records],
		reps: 0,
		deadline: null,
		status: 'ready' as const
	};
	if (draft.format === 'emom')
		return {
			...next,
			phase: 'rest',
			status: draft.status,
			remainingMs: guideRemaining(draft, now) + (step.groupRest ?? 0) * 1000,
			deadline: draft.deadline === null ? null : draft.deadline + (step.groupRest ?? 0) * 1000
		};
	if (next.step === steps.length)
		return {
			...next,
			phase: 'review',
			remainingMs: 0,
			elapsedMs: guideElapsed(draft, now),
			resumedAt: null,
			finishedAt: new Date(now).toISOString()
		};
	const rest =
		step.groupRest ??
		(step.side === 'left'
			? Math.min(10, draft.restSeconds)
			: (
						draft.format === 'circuit'
							? steps[next.step].set !== step.set
							: steps[next.step].exercise === step.exercise
				  )
				? draft.restSeconds
				: (draft.exerciseRestSeconds ?? draft.restSeconds));
	return rest === 0
		? nextGuideSet(next)
		: {
				...next,
				phase: 'rest',
				status: 'running',
				remainingMs: rest * 1000,
				deadline: now + rest * 1000
			};
};
// Keep every interval anchored to the original minute, even after background throttling.
export const advanceEmom = (draft: GuidedDraft, now = Date.now()): GuidedDraft => {
	if (draft.format !== 'emom' || draft.status !== 'running') return draft;
	if (draft.deadline === null || (draft.phase === 'rest' && now < draft.deadline)) return draft;
	const steps = guideSteps(draft.session, 'emom');
	let current = draft;
	while (current.deadline !== null) {
		const end = current.deadline;
		if (current.phase === 'work') {
			const step = steps[current.step];
			if (!step) return current;
			const isTimed = !isRoundEmom(current.session.routine) && step.mode === 'time';
			const cutoff = isTimed ? end - 60000 + step.target * 1000 : end;
			if (now < cutoff) break;
			current = completeGuideSet(current, cutoff, !isTimed);
		}
		if (current.deadline !== end) continue;
		if (now < end) break;
		if (current.step >= steps.length)
			return {
				...current,
				phase: 'review',
				status: 'ready',
				remainingMs: 0,
				deadline: null,
				elapsedMs: guideElapsed(current, end),
				resumedAt: null,
				finishedAt: new Date(end).toISOString()
			};
		current = nextGuideSet(current, end);
	}
	return current;
};
export const summarizeGuide = (draft: GuidedDraft, now = Date.now()): GuidedSummary => ({
	elapsedMs: guideElapsed(draft, now),
	restSeconds: draft.restSeconds,
	exerciseRestSeconds: draft.exerciseRestSeconds ?? draft.restSeconds,
	...(draft.roundsOverride === undefined ? {} : { rounds: draft.roundsOverride }),
	workout: draft.session.workout ?? 'custom',
	startedAt: draft.startedAt,
	finishedAt:
		draft.finishedAt ??
		(draft.phase === 'review' ? draft.records.at(-1)?.completedAt : undefined) ??
		new Date(now).toISOString(),
	records: draft.records
});
export const guideNotes = (summary: GuidedSummary) =>
	`Guided strength: ${summary.records.filter((set) => !set.isSkipped).length}/${summary.records.length} side-sets completed.${summary.elapsedMs === undefined ? '' : `\nTotal workout time: ${elapsedClock(summary.elapsedMs)}`}\n${summary.records.map((set) => `${set.exercise} · set ${set.set}${set.side === 'both' ? '' : ` · ${set.side}`} · ${set.actual} ${set.mode === 'time' ? 'sec' : 'reps'}${set.weight === undefined ? '' : set.weight === 0 ? ' · bodyweight' : ` · ${set.weight} ${set.weightUnit} / bell`}${set.isSkipped ? ' · skipped/partial' : ''}`).join('\n')}`;

export const isGuideRecorded = (data: TrainingData, draft: GuidedDraft) => {
	const recorded = data.entries[draft.session.id]?.guided;
	return (
		draft.phase === 'review' &&
		recorded?.startedAt === draft.startedAt &&
		recorded?.finishedAt === (draft.finishedAt ?? draft.records.at(-1)?.completedAt)
	);
};
export const recordGuidedWorkout = (data: TrainingData, draft: GuidedDraft): TrainingData => {
	if (
		draft.phase !== 'review' ||
		!draft.records.some((record) => !record.isSkipped) ||
		isGuideRecorded(data, draft)
	)
		return { ...data, guidedDraft: draft };
	const summary = summarizeGuide(draft);
	const previous = data.entries[draft.session.id];
	const entry: Entry = {
		...(previous?.importedActivity ? { importedActivity: previous.importedActivity } : {}),
		date: draft.session.date,
		title: draft.session.title,
		kind: 'strength',
		status: 'done',
		miles: 0,
		gain: 0,
		minutes: Math.max(1, Math.ceil((summary.elapsedMs ?? 0) / 60_000)),
		...(previous?.averageHeartRate !== undefined
			? { averageHeartRate: previous.averageHeartRate }
			: {}),
		...(previous?.heartRateReference ? { heartRateReference: previous.heartRateReference } : {}),
		notes: [guideNotes(summary), previous?.notes ? `Previous notes:\n${previous.notes}` : '']
			.filter(Boolean)
			.join('\n\n'),
		guided: summary
	};
	const entries = { ...data.entries, [draft.session.id]: entry };
	return {
		...data,
		entries,
		guidedDraft: draft,
		strengthSettings: rememberedSettings(data.strengthSettings, entries)
	};
};

const isNumber = (value: unknown, maximum = 1_000_000_000_000_000) =>
	typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= maximum;
const isTimestamp = (value: unknown) =>
	typeof value === 'string' && Number.isFinite(Date.parse(value));
const isRecord = (value: unknown, workout: string): value is GuidedSet => {
	if (!value || typeof value !== 'object') return false;
	const set = value as GuidedSet;
	return (
		typeof set.key === 'string' &&
		typeof set.exercise === 'string' &&
		set.exercise.length <= 100 &&
		Number.isInteger(set.set) &&
		set.set >= 1 &&
		set.set <= (workout === 'custom' ? 60 : 10) &&
		['both', 'left', 'right'].includes(set.side) &&
		['time', 'reps'].includes(set.mode) &&
		isNumber(set.target, 1000) &&
		isNumber(set.actual, 1000) &&
		typeof set.isSkipped === 'boolean' &&
		(set.isTargetCustom === undefined || typeof set.isTargetCustom === 'boolean') &&
		(!set.isTargetCustom || isExerciseTargets({ [set.exercise]: set.target }, workout)) &&
		isTimestamp(set.completedAt) &&
		(set.weight === undefined ||
			(isNumber(set.weight, 1000) && ['kg', 'lb'].includes(set.weightUnit ?? '')))
	);
};
export const isGuidedSummary = (value: unknown): value is GuidedSummary => {
	if (!value || typeof value !== 'object') return false;
	const summary = value as GuidedSummary;
	return (
		(summary.elapsedMs === undefined || isNumber(summary.elapsedMs)) &&
		(summary.restSeconds === undefined || isNumber(summary.restSeconds, 600)) &&
		(summary.exerciseRestSeconds === undefined || isNumber(summary.exerciseRestSeconds, 600)) &&
		(summary.rounds === undefined ||
			(Number.isInteger(summary.rounds) &&
				summary.rounds >= 1 &&
				summary.rounds <= (summary.workout === 'custom' ? 60 : 10))) &&
		(summary.workout === 'custom' ||
			strengthWorkouts.some((workout) => workout.id === summary.workout)) &&
		isTimestamp(summary.startedAt) &&
		isTimestamp(summary.finishedAt) &&
		Array.isArray(summary.records) &&
		summary.records.length <= 300 &&
		summary.records.every((record) => isRecord(record, summary.workout))
	);
};
export const isGuidedDraft = (value: unknown): value is GuidedDraft => {
	if (!value || typeof value !== 'object') return false;
	const draft = value as GuidedDraft;
	const session = draft.session;
	return (
		(draft.elapsedMs === undefined || isNumber(draft.elapsedMs)) &&
		(draft.resumedAt === undefined || draft.resumedAt === null || isNumber(draft.resumedAt)) &&
		(draft.finishedAt === undefined || isTimestamp(draft.finishedAt)) &&
		(session?.routine
			? draft.format === session.routine.format
			: draft.format === undefined || ['circuit', 'sets'].includes(draft.format)) &&
		(draft.roundsOverride === undefined ||
			(Number.isInteger(draft.roundsOverride) &&
				draft.roundsOverride >= 1 &&
				draft.roundsOverride <= (session?.routine ? 60 : 10))) &&
		draft.version === 1 &&
		Boolean(
			session &&
			session.kind === 'strength' &&
			typeof session.id === 'string' &&
			/^\d{4}-\d{2}-\d{2}-(strength[A-G]|activity-\d+)$/.test(session.id) &&
			session.id.startsWith(session.date) &&
			/^\d{4}-\d{2}-\d{2}$/.test(session.date) &&
			typeof session.title === 'string' &&
			typeof session.detail === 'string' &&
			session.miles === 0 &&
			session.gain === 0 &&
			Number.isInteger(session.sets) &&
			(session.sets ?? 0) >= 1 &&
			(session.routine !== undefined
				? isRoutineSession(session)
				: (session.sets ?? 0) <= 10 &&
					strengthWorkouts.some((workout) => workout.id === session.workout))
		) &&
		['setup', 'work', 'rest', 'review'].includes(draft.phase) &&
		['ready', 'running', 'paused'].includes(draft.status) &&
		isNumber(draft.reps, 1000) &&
		isNumber(draft.remainingMs, draft.format === 'emom' ? 660_000 : 600_000) &&
		(draft.deadline === null || isNumber(draft.deadline)) &&
		isNumber(draft.restSeconds, 600) &&
		(draft.exerciseRestSeconds === undefined || isNumber(draft.exerciseRestSeconds, 600)) &&
		(draft.weightUnit === undefined || ['kg', 'lb'].includes(draft.weightUnit)) &&
		(draft.weights === undefined ||
			(session.routine
				? typeof draft.weights === 'object' &&
					draft.weights !== null &&
					Object.entries(draft.weights).every(
						([i, w]) =>
							Number.isInteger(Number(i)) &&
							!!leaves(session.routine!.movements)[Number(i)] &&
							isNumber(w, 1000)
					)
				: isWeights(draft.weights))) &&
		(draft.targets === undefined || isExerciseTargets(draft.targets, session.workout ?? '')) &&
		Number.isInteger(draft.step) &&
		draft.step >= 0 &&
		draft.step <= guideSteps(session).length &&
		isTimestamp(draft.startedAt) &&
		Array.isArray(draft.records) &&
		draft.records.length === draft.step &&
		draft.records.every((record) => isRecord(record, session.workout ?? 'custom'))
	);
};
