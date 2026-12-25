import { strengthWorkouts, targetLimit } from './strength.ts';
import type { Session } from './training.ts';

export type Movement = {
	name: string;
	mode: 'reps' | 'time';
	target: number;
	isPerSide: boolean;
	weight?: number;
};
export type Routine = {
	id: string;
	name: string;
	format: 'emom' | 'circuit';
	rounds: number;
	restSeconds: number;
	exerciseRestSeconds: number;
	weightUnit: 'lb' | 'kg';
	movements: Movement[];
};

export const catalog = [
	...new Map(strengthWorkouts.flatMap((w) => [...w.exercises]).map((e) => [e.name, e])).values()
];
export const movementDose = (m: Movement) =>
	m.target + ' ' + (m.mode === 'time' ? 'sec' : 'reps') + (m.isPerSide ? ' / side' : '');
export const routineLength = (r: Routine) =>
	r.rounds * r.movements.reduce((count, m) => count + (m.isPerSide ? 2 : 1), 0);
export const routineLabel = (r: Routine) =>
	r.format === 'emom'
		? 'EMOM · ' + routineLength(r) + ' min · ' + r.rounds + ' rounds'
		: 'Circuit · ' + r.rounds + ' rounds';
export const sessionWorkout = (session: Session) =>
	session.routine
		? {
				name: session.routine.name,
				exercises: session.routine.movements.map((m) => ({
					name: m.name,
					dose: movementDose(m),
					cue: catalog.find((e) => e.name === m.name)?.cue ?? ''
				}))
			}
		: strengthWorkouts.find((w) => w.id === session.workout);

const validName = (s: string) => typeof s === 'string' && s.trim().length > 0 && s.length <= 60;
const inRange = (n: number, min: number, max: number) =>
	Number.isInteger(n) && n >= min && n <= max;
export const isRoutine = (r: Routine) =>
	Boolean(
		r &&
		typeof r.id === 'string' &&
		/^routine-[a-z0-9-]+$/.test(r.id) &&
		validName(r.name) &&
		['emom', 'circuit'].includes(r.format) &&
		['kg', 'lb'].includes(r.weightUnit) &&
		inRange(r.rounds, 1, 60) &&
		inRange(r.restSeconds, 0, 600) &&
		inRange(r.exerciseRestSeconds, 0, 600) &&
		Array.isArray(r.movements) &&
		inRange(r.movements.length, 1, 20) &&
		r.movements.every(
			(m) =>
				m &&
				validName(m.name) &&
				typeof m.isPerSide === 'boolean' &&
				['reps', 'time'].includes(m.mode) &&
				inRange(m.target, 1, r.format === 'emom' && m.mode === 'time' ? 60 : targetLimit(m.mode)) &&
				(m.weight === undefined || (Number.isFinite(m.weight) && m.weight >= 0 && m.weight <= 1000))
		) &&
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
	...(routine.format === 'emom' ? { plannedMinutes: routineLength(routine) } : {})
});
