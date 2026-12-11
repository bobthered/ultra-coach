import type { Entry } from './training.ts';

// Session-RPE load is an internal-load estimate in arbitrary units, not a mileage conversion.
export const sessionTrainingLoad = (
	entry: Pick<Entry, 'status' | 'isNoteOnly' | 'minutes' | 'rpe'>
) =>
	entry.status === 'done' &&
	!entry.isNoteOnly &&
	entry.rpe !== null &&
	Number.isFinite(entry.rpe) &&
	entry.rpe >= 1 &&
	entry.rpe <= 10 &&
	Number.isFinite(entry.minutes) &&
	entry.minutes > 0
		? Math.round(entry.minutes * entry.rpe * 10) / 10
		: null;

export const activitySummary = (entry: Entry) => {
	if (entry.status !== 'done' || entry.isNoteOnly) return '';
	const load = sessionTrainingLoad(entry);
	return [
		entry.activityMode === 'ruck'
			? `Ruck · ${entry.packWeightLb} lb pack`
			: entry.activityMode === 'walk'
				? 'Walk'
				: '',
		load === null
			? 'Session load: effort not recorded'
			: `Session load: ${load.toLocaleString('en-US')} AU`
	]
		.filter(Boolean)
		.join(' · ');
};
