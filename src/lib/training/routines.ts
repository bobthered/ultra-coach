import { workoutSettings, type StrengthSettings } from './strength-settings.ts';
import { strengthWorkouts, targetLimit, exerciseFormat } from './strength.ts';
import type { Session } from './training.ts';

export type Movement = {
	name: string;
	mode: 'reps' | 'time';
	target: number;
	isPerSide: boolean;
	weight?: number;
};
export type ExerciseSet = {
	items: RoutineItem[];
	repeats: number;
	restSeconds: number;
	afterSeconds: number;
};
export type RoutineItem = Movement | ExerciseSet;
export type Routine = {
	id: string;
	name: string;
	format: 'emom' | 'circuit';
	emomMode?: 'movement' | 'round';
	rounds: number;
	restSeconds: number;
	exerciseRestSeconds: number;
	weightUnit: 'lb' | 'kg';
	movements: RoutineItem[];
};

export const catalog = [
	...new Map(strengthWorkouts.flatMap((w) => [...w.exercises]).map((e) => [e.name, e])).values()
];
export const movement = (name = 'Goblet squat'): Movement => {
	const { mode, target, isPerSide } = exerciseFormat(
		catalog.find((e) => e.name === name)?.dose ?? '10 reps'
	);
	return { name, mode, target, isPerSide };
};
export const movementDose = (m: Movement) =>
	m.target + ' ' + (m.mode === 'time' ? 'sec' : 'reps') + (m.isPerSide ? ' / side' : '');
export const leaves = (items: RoutineItem[]): Movement[] =>
	items.flatMap((item) => ('items' in item ? leaves(item.items) : [item]));
const countItems = (items: RoutineItem[]): number =>
	items.reduce(
		(sum, item) =>
			sum + ('items' in item ? item.repeats * countItems(item.items) : item.isPerSide ? 2 : 1),
		0
	);
export const routineLength = (r: Routine) => r.rounds * countItems(r.movements);
export const describeItems = (items: RoutineItem[]): string =>
	items
		.map((item) =>
			'items' in item
				? item.repeats +
					'× [' +
					describeItems(item.items) +
					'] · ' +
					item.restSeconds +
					's between repeats · ' +
					item.afterSeconds +
					's after'
				: item.name + ' · ' + movementDose(item)
		)
		.join(' / ');

// A pass through the tree keeps the same weight slot on every repeat of a movement.
export const routineSequence = (r: Routine) => {
	const sequence: { index: number; group: string; rest?: number }[] = [];
	let index = 0;
	const visit = (items: RoutineItem[], path: string) => {
		for (const [i, item] of items.entries()) {
			if (!('items' in item)) {
				sequence.push({ index: index++, group: path });
				continue;
			}
			const start = index;
			for (let repeat = 1; repeat <= item.repeats; repeat++) {
				index = start;
				visit(
					item.items,
					path + (path ? ' › ' : '') + 'Set ' + (i + 1) + ' · ' + repeat + '/' + item.repeats
				);
				sequence[sequence.length - 1].rest =
					repeat < item.repeats ? item.restSeconds : item.afterSeconds;
			}
		}
	};
	visit(r.movements, '');
	return sequence;
};
export const isRoundEmom = (routine?: Routine) =>
	routine?.format === 'emom' && routine.emomMode === 'round';
export const emomSeconds = (r: Routine) => {
	if (isRoundEmom(r)) return (r.rounds || 0) * 60;
	if (!isRoutine(r)) return 0;
	const sequence = routineSequence(r);
	return (
		routineLength(r) * 60 +
		sequence.reduce((sum, s) => sum + (s.rest ?? 0), 0) * r.rounds -
		(sequence.at(-1)?.rest ?? 0)
	);
};
export const routineLabel = (r: Routine) => {
	const seconds = r.format === 'emom' ? emomSeconds(r) : 0;
	return (
		(r.format === 'emom'
			? (isRoundEmom(r) ? 'EMOM · Whole round · ' : 'EMOM · ') +
				Math.floor(seconds / 60) +
				' min ' +
				(seconds % 60 ? (seconds % 60) + 's ' : '')
			: 'Circuit ') +
		'· ' +
		r.rounds +
		' rounds'
	);
};
export const planRoutineId = (id: string) => 'routine-plan-' + id;
export const planTemplate = (
	workout: (typeof strengthWorkouts)[number],
	settings: StrengthSettings,
	rounds: number
): Routine => {
	const config = workoutSettings(settings, workout.id);
	return {
		id: planRoutineId(workout.id),
		name: workout.name,
		format: 'circuit',
		rounds: config.rounds ?? rounds,
		restSeconds: config.restSetSeconds,
		exerciseRestSeconds: config.restExerciseSeconds,
		weightUnit: config.weightUnit,
		movements: workout.exercises.map(({ name, dose }) => {
			const { target, mode, isPerSide } = exerciseFormat(dose);
			return {
				name,
				mode,
				isPerSide,
				target: config.targets?.[name] ?? target,
				weight: config.weights[name]
			};
		})
	};
};
export const applyPlanRoutine = (s: Session, routines: Routine[]): Session => {
	const routine = s.workout && routines.find((r) => r.id === planRoutineId(s.workout!));
	if (!routine) return s;
	return {
		...s,
		workout: undefined,
		routine,
		sets: routine.rounds,
		title: routine.name,
		detail: routineLabel(routine)
	};
};
export const sessionWorkout = (session: Session) =>
	session.routine
		? {
				name: session.routine.name,
				exercises: leaves(session.routine.movements).map((m) => ({
					name: m.name,
					dose: movementDose(m),
					cue: catalog.find((e) => e.name === m.name)?.cue ?? ''
				}))
			}
		: strengthWorkouts.find((w) => w.id === session.workout);

const validName = (s: string) => typeof s === 'string' && s.trim().length > 0 && s.length <= 60;
const inRange = (n: number, min: number, max: number) =>
	Number.isInteger(n) && n >= min && n <= max;
const validItems = (items: RoutineItem[], format: Routine['format'], depth: number): boolean =>
	depth <= 20 &&
	Array.isArray(items) &&
	inRange(items.length, 1, 20) &&
	items.every(
		(m) =>
			m &&
			typeof m === 'object' &&
			('items' in m
				? inRange(m.repeats, 1, 60) &&
					inRange(m.restSeconds, 0, 600) &&
					inRange(m.afterSeconds, 0, 600) &&
					validItems(m.items, format, depth + 1)
				: validName(m.name) &&
					typeof m.isPerSide === 'boolean' &&
					['reps', 'time'].includes(m.mode) &&
					inRange(m.target, 1, format === 'emom' && m.mode === 'time' ? 60 : targetLimit(m.mode)) &&
					(m.weight === undefined ||
						(Number.isFinite(m.weight) && m.weight >= 0 && m.weight <= 1000)))
	);
export const isRoutine = (r: Routine) =>
	Boolean(
		r &&
		typeof r.id === 'string' &&
		/^routine-(?:[a-z0-9-]+|plan-[A-G])$/.test(r.id) &&
		validName(r.name) &&
		['emom', 'circuit'].includes(r.format) &&
		(r.emomMode === undefined || ['movement', 'round'].includes(r.emomMode)) &&
		['kg', 'lb'].includes(r.weightUnit) &&
		inRange(r.rounds, 1, 60) &&
		inRange(r.restSeconds, 0, 600) &&
		inRange(r.exerciseRestSeconds, 0, 600) &&
		validItems(r.movements, r.format, 0) &&
		leaves(r.movements).length <= 20 &&
		routineLength(r) <= 300
	);
export const isRoutineSession = (s: Session) =>
	!!s.routine &&
	s.kind === 'strength' &&
	!s.workout &&
	isRoutine(s.routine) &&
	s.sets === s.routine.rounds;

export const routineSession = (routine: Routine, date: string): Session => ({
	id: date + '-activity-' + Date.now(),
	date,
	kind: 'strength',
	title: routine.name,
	detail: routineLabel(routine),
	miles: 0,
	gain: 0,
	sets: routine.rounds,
	routine,
	...(routine.format === 'emom' ? { plannedMinutes: emomSeconds(routine) / 60 } : {})
});
