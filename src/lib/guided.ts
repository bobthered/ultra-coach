import { strengthWorkouts } from './strength.ts';
import type { Session } from './training.ts';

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
};
export type GuidedSummary = {
	workout: string;
	startedAt: string;
	finishedAt: string;
	records: GuidedSet[];
};
export type GuidedDraft = {
	version: 1;
	session: Session;
	step: number;
	phase: 'work' | 'rest' | 'review';
	status: 'ready' | 'running' | 'paused';
	reps: number;
	remainingMs: number;
	deadline: number | null;
	restSeconds: number;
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
export const guideSteps = (session: Session): GuideStep[] => {
	const workout = strengthWorkouts.find((item) => item.id === session.workout);
	if (!workout) return [];
	return workout.exercises.flatMap((exercise, index) => {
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
};
export const createGuide = (session: Session, now = Date.now()): GuidedDraft => {
	const steps = guideSteps(session);
	if (session.kind !== 'strength' || !steps.length)
		throw new Error('This session has no strength exercises.');
	return {
		version: 1,
		session: { ...session },
		step: 0,
		phase: 'work',
		status: 'ready',
		reps: 0,
		remainingMs: steps[0].mode === 'time' ? steps[0].target * 1000 : 0,
		deadline: null,
		restSeconds: session.strengthStyle === 'support' ? 30 : 90,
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
	const step = guideSteps(draft.session)[draft.step];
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
	const steps = guideSteps(draft.session);
	const step = steps[draft.step];
	if (!step || draft.phase !== 'work') throw new Error('No active set.');
	if (
		!isSkipped &&
		(step.mode === 'reps'
			? draft.reps < step.target
			: guideRemaining(draft, now) > 0 || draft.status === 'ready')
	)
		throw new Error('Finish the target or mark this set skipped.');
	const actual =
		step.mode === 'reps'
			? draft.reps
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
		completedAt: new Date(now).toISOString()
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
	const rest = step.side === 'left' ? Math.min(10, draft.restSeconds) : draft.restSeconds;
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
	workout: draft.session.workout ?? '',
	startedAt: draft.startedAt,
	finishedAt: new Date(now).toISOString(),
	records: draft.records
});
export const guideNotes = (summary: GuidedSummary) =>
	`Guided strength: ${summary.records.filter((set) => !set.isSkipped).length}/${summary.records.length} side-sets completed.\n${summary.records.map((set) => `${set.exercise} · set ${set.set}${set.side === 'both' ? '' : ` · ${set.side}`} · ${set.actual} ${set.mode === 'time' ? 'sec' : 'reps'}${set.isSkipped ? ' · skipped/partial' : ''}`).join('\n')}`;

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
		isTimestamp(set.completedAt)
	);
};
export const isGuidedSummary = (value: unknown): value is GuidedSummary => {
	if (!value || typeof value !== 'object') return false;
	const summary = value as GuidedSummary;
	return (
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
		Number.isInteger(draft.step) &&
		draft.step >= 0 &&
		draft.step <= guideSteps(session).length &&
		isTimestamp(draft.startedAt) &&
		Array.isArray(draft.records) &&
		draft.records.length === draft.step &&
		draft.records.every(isRecord)
	);
};
