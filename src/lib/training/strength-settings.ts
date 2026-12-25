import { isExerciseTargets, strengthWorkouts, type ExerciseTargets } from './strength.ts';
import type { Entry, Session } from './training.ts';

export type WorkoutId = (typeof strengthWorkouts)[number]['id'];
export type WorkoutSettings = {
	weightUnit: 'kg' | 'lb';
	restSetSeconds: number;
	restExerciseSeconds: number;
	weights: Record<string, number>;
	targets?: ExerciseTargets;
	rounds?: number;
	updatedAt?: string;
};
export type StrengthSettings = Partial<Record<WorkoutId, WorkoutSettings>>;

export const configuredStrengthSession = (
	session: Session,
	settings: StrengthSettings | undefined
): Session => {
	const rounds =
		session.kind === 'strength' && session.workout
			? settings?.[session.workout]?.rounds
			: undefined;
	if (rounds === undefined) return session;
	return {
		...session,
		sets: rounds,
		detail: session.detail
			.replace(/^\d+ sets per exercise\b/, `${rounds} circuit rounds`)
			.replace(/^\d+ easy sets\b/, `${rounds} easy circuit rounds`)
	};
};

export const workoutSettings = (
	settings: StrengthSettings | undefined,
	id: WorkoutId
): WorkoutSettings =>
	settings?.[id] ?? {
		weightUnit: 'lb',
		restSetSeconds: id === 'A' || id === 'B' ? 90 : 30,
		restExerciseSeconds: id === 'A' || id === 'B' ? 120 : 45,
		weights: {}
	};

export const isWeights = (value: unknown): value is Record<string, number> =>
	Boolean(value) &&
	typeof value === 'object' &&
	!Array.isArray(value) &&
	Object.entries(value as Record<string, unknown>).every(
		([name, weight]) =>
			strengthWorkouts.some((workout) =>
				workout.exercises.some((exercise) => exercise.name === name)
			) &&
			typeof weight === 'number' &&
			Number.isFinite(weight) &&
			weight >= 0 &&
			weight <= 1000
	);

export const isStrengthSettings = (value: unknown): value is StrengthSettings =>
	Boolean(value) &&
	typeof value === 'object' &&
	!Array.isArray(value) &&
	Object.entries(value as Record<string, WorkoutSettings>).every(
		([id, setting]) =>
			strengthWorkouts.some((workout) => workout.id === id) &&
			Boolean(setting) &&
			(setting.rounds === undefined ||
				(Number.isInteger(setting.rounds) && setting.rounds >= 1 && setting.rounds <= 10)) &&
			(setting.updatedAt === undefined ||
				(typeof setting.updatedAt === 'string' &&
					Number.isFinite(Date.parse(setting.updatedAt)))) &&
			['kg', 'lb'].includes(setting.weightUnit) &&
			[setting.restSetSeconds, setting.restExerciseSeconds].every(
				(seconds) =>
					typeof seconds === 'number' && Number.isInteger(seconds) && seconds >= 0 && seconds <= 600
			) &&
			(setting.targets === undefined || isExerciseTargets(setting.targets, id)) &&
			isWeights(setting.weights)
	);

export const convertWeights = (setting: WorkoutSettings, unit: 'kg' | 'lb'): WorkoutSettings => ({
	...setting,
	weightUnit: unit,
	weights: Object.fromEntries(
		Object.entries(setting.weights).map(([name, weight]) => [
			name,
			unit === setting.weightUnit
				? weight
				: Math.round(weight * (unit === 'lb' ? 2.20462262 : 1 / 2.20462262) * 100) / 100
		])
	)
});

export const adjustWeight = (weight: number | undefined, unit: 'kg' | 'lb', direction: -1 | 1) =>
	Math.min(
		1000,
		Math.max(
			0,
			Math.round(((weight ?? 0) + direction * (unit === 'lb' ? 5 : 5 / 2.20462262)) * 100) / 100
		)
	);

// Explicit settings edits win over older recordings. Otherwise use the latest completed loads.
export const rememberedSettings = (
	settings: StrengthSettings | undefined,
	entries: Record<string, Entry>
): StrengthSettings => {
	const result = { ...settings };
	const history = Object.values(entries)
		.filter((entry) => entry.status === 'done' && entry.guided)
		.sort((a, b) => Date.parse(a.guided!.finishedAt) - Date.parse(b.guided!.finishedAt));
	for (const entry of history) {
		const summary = entry.guided!;
		if (summary.workout === 'custom') continue;
		const id = summary.workout as WorkoutId;
		const current = workoutSettings(result, id);
		if (current.updatedAt && Date.parse(current.updatedAt) >= Date.parse(summary.finishedAt))
			continue;
		const completed = summary.records.filter((record) => !record.isSkipped);
		if (!completed.length) continue;
		const unit =
			completed.findLast((record) => record.weightUnit)?.weightUnit ?? current.weightUnit;
		const next = convertWeights(current, unit);
		const weights = { ...next.weights };
		const targets = { ...next.targets };
		for (const record of completed) {
			if (record.isTargetCustom) targets[record.exercise] = record.target;
			if (record.weight === undefined) continue;
			weights[record.exercise] =
				record.weightUnit === unit
					? record.weight
					: convertWeights(
							{
								...next,
								weightUnit: record.weightUnit ?? unit,
								weights: { [record.exercise]: record.weight }
							},
							unit
						).weights[record.exercise];
		}
		result[id] = {
			...next,
			weights,
			...(Object.keys(targets).length ? { targets } : {}),
			restSetSeconds: summary.restSeconds ?? next.restSetSeconds,
			restExerciseSeconds: summary.exerciseRestSeconds ?? next.restExerciseSeconds,
			...(summary.rounds === undefined ? {} : { rounds: summary.rounds }),
			updatedAt: summary.finishedAt
		};
	}
	return result;
};
