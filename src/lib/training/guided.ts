import { strengthWorkouts } from './strength.ts';
import type { Session } from './training.ts';
import { isWeights, workoutSettings, type StrengthSettings } from './strength-settings.ts';

export type GuideStep = {
	key: string;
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
	completedAt: string;
	weight?: number;
	weightUnit?: 'kg' | 'lb';
};
export type GuidedSummary = {
	restSeconds?: number;
	exerciseRestSeconds?: number;
	rounds?: number;
	workout: string;
	startedAt: string;
	finishedAt: string;
	records: GuidedSet[];
};
export type GuidedDraft = {
	format?: 'circuit' | 'sets';
	roundsOverride?: number;
	version: 1;
	session: Session;
	step: number;
	phase: 'work' | 'rest' | 'review';
	status: 'ready' | 'running' | 'paused';
	reps: number;
	remainingMs: number;
	deadline: number | null;
	restSeconds: number;
	exerciseRestSeconds?: number;
	weightUnit?: 'kg' | 'lb';
	weights?: Record<string, number>;
	records: GuidedSet[];
	startedAt: string;
};

export const exerciseSlug = (name: string) =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
export const exerciseFormat = (dose: string) => {
	const values = dose.match(/\d+/g)?.map(Number) ?? [1];
	return {
		mode: dose.includes('sec') ? ('time' as const) : ('reps' as const),
		target: values[0],
		maximum: values[1] ?? values[0],
		isPerSide: dose.includes('/ side')
	};
};
export const guideSteps = (
	session: Session,
	format: 'circuit' | 'sets' = 'circuit'
): GuideStep[] => {
	const workout = strengthWorkouts.find((item) => item.id === session.workout);
	if (!workout) return [];
	const steps = workout.exercises.flatMap((exercise, index) => {
		const format = exerciseFormat(exercise.dose);
		return Array.from({ length: session.sets ?? 2 }, (_, set) =>
			(format.isPerSide ? (['left', 'right'] as const) : (['both'] as const)).map((side) => ({
				key: `${session.workout}-${index}-${set + 1}-${side}`,
				exercise: exercise.name,
				dose: exercise.dose,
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
	const configuration = workoutSettings(settings, session.workout!);
	session = { ...session, sets: configuration.rounds ?? session.sets };
	const steps = guideSteps(session);
	if (session.kind !== 'strength' || !steps.length)
		throw new Error('This session has no strength exercises.');
	return {
		format: 'circuit',
		...(configuration.rounds === undefined ? {} : { roundsOverride: configuration.rounds }),
		version: 1,
		session: { ...session },
		step: 0,
		phase: 'work',
		status: 'ready',
		reps: 0,
		remainingMs: steps[0].mode === 'time' ? steps[0].target * 1000 : 0,
		deadline: null,
		restSeconds: configuration.restSetSeconds,
		exerciseRestSeconds: configuration.restExerciseSeconds,
		weightUnit: configuration.weightUnit,
		weights: { ...configuration.weights },
		records: [],
		startedAt: new Date(now).toISOString()
	};
};
export const guideRemaining = (draft: GuidedDraft, now = Date.now()) =>
	draft.status === 'running' && draft.deadline !== null
		? Math.max(0, draft.deadline - now)
		: draft.remainingMs;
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
export const nextGuideSet = (draft: GuidedDraft): GuidedDraft => {
	const step = guideSteps(draft.session, draft.format ?? 'sets')[draft.step];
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
	const steps = guideSteps(draft.session, draft.format ?? 'sets');
	const step = steps[draft.step];
	if (!step || draft.phase !== 'work') throw new Error('No active set.');
	const actual = !isSkipped
		? step.target
		: step.mode === 'reps'
			? 0
			: Math.max(0, Math.floor(step.target - guideRemaining(draft, now) / 1000));
	const { key, exercise, set, side, mode, target } = step;
	const record: GuidedSet = {
		key,
		exercise,
		set,
		side,
		mode,
		target,
		actual,
		isSkipped,
		completedAt: new Date(now).toISOString(),
		...(draft.weights?.[exercise] !== undefined
			? { weight: draft.weights[exercise], weightUnit: draft.weightUnit ?? 'kg' }
			: {})
	};
	const next = {
		...draft,
		step: draft.step + 1,
		records: [...draft.records, record],
		reps: 0,
		deadline: null,
		status: 'ready' as const
	};
	if (next.step === steps.length) return { ...next, phase: 'review', remainingMs: 0 };
	const rest =
		step.side === 'left'
			? Math.min(10, draft.restSeconds)
			: (
						draft.format === 'circuit'
							? steps[next.step].set !== step.set
							: steps[next.step].exercise === step.exercise
				  )
				? draft.restSeconds
				: (draft.exerciseRestSeconds ?? draft.restSeconds);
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
export const summarizeGuide = (draft: GuidedDraft, now = Date.now()): GuidedSummary => ({
	restSeconds: draft.restSeconds,
	exerciseRestSeconds: draft.exerciseRestSeconds ?? draft.restSeconds,
	...(draft.roundsOverride === undefined ? {} : { rounds: draft.roundsOverride }),
	workout: draft.session.workout ?? '',
	startedAt: draft.startedAt,
	finishedAt: new Date(now).toISOString(),
	records: draft.records
});
export const guideNotes = (summary: GuidedSummary) =>
	`Guided strength: ${summary.records.filter((set) => !set.isSkipped).length}/${summary.records.length} side-sets completed.\n${summary.records.map((set) => `${set.exercise} · set ${set.set}${set.side === 'both' ? '' : ` · ${set.side}`} · ${set.actual} ${set.mode === 'time' ? 'sec' : 'reps'}${set.weight === undefined ? '' : set.weight === 0 ? ' · bodyweight' : ` · ${set.weight} ${set.weightUnit} / bell`}${set.isSkipped ? ' · skipped/partial' : ''}`).join('\n')}`;

const isNumber = (value: unknown, maximum = 1_000_000_000_000_000) =>
	typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= maximum;
const isTimestamp = (value: unknown) =>
	typeof value === 'string' && Number.isFinite(Date.parse(value));
const isRecord = (value: unknown): value is GuidedSet => {
	if (!value || typeof value !== 'object') return false;
	const set = value as GuidedSet;
	return (
		typeof set.key === 'string' &&
		typeof set.exercise === 'string' &&
		set.exercise.length <= 100 &&
		Number.isInteger(set.set) &&
		set.set >= 1 &&
		set.set <= 10 &&
		['both', 'left', 'right'].includes(set.side) &&
		['time', 'reps'].includes(set.mode) &&
		isNumber(set.target, 1000) &&
		isNumber(set.actual, 1000) &&
		typeof set.isSkipped === 'boolean' &&
		isTimestamp(set.completedAt) &&
		(set.weight === undefined ||
			(isNumber(set.weight, 1000) && ['kg', 'lb'].includes(set.weightUnit ?? '')))
	);
};
export const isGuidedSummary = (value: unknown): value is GuidedSummary => {
	if (!value || typeof value !== 'object') return false;
	const summary = value as GuidedSummary;
	return (
		(summary.restSeconds === undefined || isNumber(summary.restSeconds, 600)) &&
		(summary.exerciseRestSeconds === undefined || isNumber(summary.exerciseRestSeconds, 600)) &&
		(summary.rounds === undefined ||
			(Number.isInteger(summary.rounds) && summary.rounds >= 1 && summary.rounds <= 10)) &&
		strengthWorkouts.some((workout) => workout.id === summary.workout) &&
		isTimestamp(summary.startedAt) &&
		isTimestamp(summary.finishedAt) &&
		Array.isArray(summary.records) &&
		summary.records.length <= 300 &&
		summary.records.every(isRecord)
	);
};
export const isGuidedDraft = (value: unknown): value is GuidedDraft => {
	if (!value || typeof value !== 'object') return false;
	const draft = value as GuidedDraft;
	const session = draft.session;
	return (
		(draft.format === undefined || ['circuit', 'sets'].includes(draft.format)) &&
		(draft.roundsOverride === undefined ||
			(Number.isInteger(draft.roundsOverride) &&
				draft.roundsOverride >= 1 &&
				draft.roundsOverride <= 10)) &&
		draft.version === 1 &&
		Boolean(
			session &&
			session.kind === 'strength' &&
			typeof session.id === 'string' &&
			/^\d{4}-\d{2}-\d{2}-strength[A-G]$/.test(session.id) &&
			session.id.startsWith(session.date) &&
			/^\d{4}-\d{2}-\d{2}$/.test(session.date) &&
			typeof session.title === 'string' &&
			typeof session.detail === 'string' &&
			session.miles === 0 &&
			session.gain === 0 &&
			Number.isInteger(session.sets) &&
			(session.sets ?? 0) >= 1 &&
			(session.sets ?? 0) <= 10 &&
			strengthWorkouts.some((workout) => workout.id === session.workout)
		) &&
		['work', 'rest', 'review'].includes(draft.phase) &&
		['ready', 'running', 'paused'].includes(draft.status) &&
		isNumber(draft.reps, 1000) &&
		isNumber(draft.remainingMs, 600_000) &&
		(draft.deadline === null || isNumber(draft.deadline)) &&
		isNumber(draft.restSeconds, 600) &&
		(draft.exerciseRestSeconds === undefined || isNumber(draft.exerciseRestSeconds, 600)) &&
		(draft.weightUnit === undefined || ['kg', 'lb'].includes(draft.weightUnit)) &&
		(draft.weights === undefined || isWeights(draft.weights)) &&
		Number.isInteger(draft.step) &&
		draft.step >= 0 &&
		draft.step <= guideSteps(session).length &&
		isTimestamp(draft.startedAt) &&
		Array.isArray(draft.records) &&
		draft.records.length === draft.step &&
		draft.records.every(isRecord)
	);
};
