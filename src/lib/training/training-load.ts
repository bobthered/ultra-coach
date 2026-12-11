import type { Entry } from './training.ts';

export type HeartRateSettings = { restingHeartRate: number; maxHeartRate: number };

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

// Banister's 0.64 / 1.92 weighting using session-average HR, rather than a full HR trace.
// Saved references keep recorded sessions stable when current HR settings change.
export const sessionTrainingLoad = (
	entry: Pick<
		Entry,
		'status' | 'isNoteOnly' | 'minutes' | 'averageHeartRate' | 'heartRateReference'
	>,
	settings?: HeartRateSettings
) => {
	const reference = entry.heartRateReference ?? settings;
	if (
		entry.status !== 'done' ||
		entry.isNoteOnly ||
		!Number.isFinite(entry.minutes) ||
		entry.minutes <= 0 ||
		!isHeartRateSettings(reference) ||
		entry.averageHeartRate === undefined ||
		!Number.isInteger(entry.averageHeartRate) ||
		entry.averageHeartRate < 30 ||
		entry.averageHeartRate > 250 ||
		entry.averageHeartRate < reference.restingHeartRate ||
		entry.averageHeartRate > reference.maxHeartRate
	)
		return null;
	const reserve =
		(entry.averageHeartRate - reference.restingHeartRate) /
		(reference.maxHeartRate - reference.restingHeartRate);
	return Math.round(entry.minutes * reserve * 0.64 * Math.exp(1.92 * reserve) * 10) / 10;
};

export const activitySummary = (entry: Entry, settings?: HeartRateSettings) => {
	if (entry.status !== 'done' || entry.isNoteOnly) return '';
	const load = sessionTrainingLoad(entry, settings);
	return [
		entry.activityMode === 'ruck'
			? `Ruck · ${entry.packWeightLb} lb pack`
			: entry.activityMode === 'walk'
				? 'Walk'
				: '',
		entry.averageHeartRate === undefined ? '' : `Avg HR: ${entry.averageHeartRate} bpm`,
		load === null
			? 'HR load: unavailable'
			: `HR load: ${load.toLocaleString('en-US')} TRIMP (average-HR estimate)`
	]
		.filter(Boolean)
		.join(' · ');
};
