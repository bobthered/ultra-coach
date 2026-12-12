import type { Entry } from './training.ts';

export type HeartRateSettings = { restingHeartRate: number; maxHeartRate: number };
export type TrainingLoadGoals = Record<string, number>;

export const isTrainingLoadGoals = (value: unknown): value is TrainingLoadGoals => {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	return Object.entries(value).every(([week, goal]) => {
		const date = new Date(`${week}T12:00:00`);
		return (
			/^\d{4}-\d{2}-\d{2}$/.test(week) &&
			Number.isFinite(date.getTime()) &&
			date.getFullYear() === Number(week.slice(0, 4)) &&
			date.getMonth() + 1 === Number(week.slice(5, 7)) &&
			date.getDate() === Number(week.slice(8, 10)) &&
			date.getDay() === 1 &&
			typeof goal === 'number' &&
			Number.isInteger(goal) &&
			goal >= 1 &&
			goal <= 10000
		);
	});
};

export const isHeartRateSettings = (value: unknown): value is HeartRateSettings => {
	if (!value || typeof value !== 'object') return false;
	const settings = value as HeartRateSettings;
	return (
		Number.isInteger(settings.restingHeartRate) &&
		settings.restingHeartRate >= 25 &&
		settings.restingHeartRate <= 150 &&
		Number.isInteger(settings.maxHeartRate) &&
		settings.maxHeartRate >= 80 &&
		settings.maxHeartRate <= 250 &&
		settings.maxHeartRate > settings.restingHeartRate
	);
};

type LoadEntry = Pick<
	Entry,
	| 'status'
	| 'isNoteOnly'
	| 'minutes'
	| 'averageHeartRate'
	| 'heartRateReference'
	| 'importedActivity'
>;

export const sessionLoadDetails = (entry: LoadEntry, settings?: HeartRateSettings) => {
	const reference = entry.heartRateReference ?? settings;
	if (
		entry.status !== 'done' ||
		entry.isNoteOnly ||
		!Number.isFinite(entry.minutes) ||
		entry.minutes <= 0 ||
		!isHeartRateSettings(reference)
	)
		return null;

	const stressPerMinute = (bpm: number) => {
		const reserve = Math.max(
			0,
			(bpm - reference.restingHeartRate) / (reference.maxHeartRate - reference.restingHeartRate)
		);
		return reserve * 0.64 * Math.exp(1.92 * reserve);
	};
	const source = entry.importedActivity;
	const trace = source?.heartRate;
	// Explicit HR or duration edits take precedence over the original FIT trace.
	if (
		trace &&
		entry.minutes === source.minutes &&
		entry.averageHeartRate === source.averageHeartRate
	) {
		let load = 0;
		let covered = 0;
		for (const [bpm, seconds] of trace.bins) {
			if (bpm > reference.maxHeartRate) continue;
			covered += seconds;
			load += (seconds / 60) * stressPerMinute(bpm);
		}
		if (covered >= trace.seconds * 0.95)
			return { load: Math.round(load * 10) / 10, method: 'FIT heart-rate samples' };
	}
	const bpm = entry.averageHeartRate;
	if (
		bpm === undefined ||
		!Number.isInteger(bpm) ||
		bpm < 30 ||
		bpm > 250 ||
		bpm < reference.restingHeartRate ||
		bpm > reference.maxHeartRate
	)
		return null;
	return {
		load: Math.round(entry.minutes * stressPerMinute(bpm) * 10) / 10,
		method: 'average-HR estimate'
	};
};

export const sessionTrainingLoad = (entry: LoadEntry, settings?: HeartRateSettings) =>
	sessionLoadDetails(entry, settings)?.load ?? null;

export const activitySummary = (entry: Entry, settings?: HeartRateSettings) => {
	if (entry.status !== 'done' || entry.isNoteOnly) return '';
	const result = sessionLoadDetails(entry, settings);
	return [
		entry.activityMode === 'ruck'
			? `Ruck · ${entry.packWeightLb} lb pack`
			: entry.activityMode === 'walk'
				? 'Walk'
				: '',
		entry.averageHeartRate === undefined ? '' : `Avg HR: ${entry.averageHeartRate} bpm`,
		result === null
			? 'HR load: unavailable'
			: `HR load: ${result.load.toLocaleString('en-US')} TRIMP (${result.method})`
	]
		.filter(Boolean)
		.join(' · ');
};
