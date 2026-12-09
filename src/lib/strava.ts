import { isImportedActivity, type ImportedActivity } from './training.ts';

export const normalizeStravaActivity = (value: unknown): ImportedActivity | null => {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;
	if (
		!Number.isSafeInteger(raw.id) ||
		typeof raw.name !== 'string' ||
		typeof raw.start_date_local !== 'string' ||
		typeof raw.distance !== 'number' ||
		typeof raw.total_elevation_gain !== 'number' ||
		typeof raw.moving_time !== 'number'
	)
		return null;
	const sport = String(raw.sport_type ?? raw.type);
	const activity: ImportedActivity = {
		id: `strava-${String(raw.id)}`,
		date: raw.start_date_local.slice(0, 10),
		title: raw.name,
		kind: ['Run', 'TrailRun', 'VirtualRun'].includes(sport)
			? 'run'
			: sport === 'Hike'
				? 'hike'
				: sport === 'WeightTraining'
					? 'strength'
					: 'other',
		miles: Math.round((raw.distance / 1609.344) * 100) / 100,
		gain: Math.round(raw.total_elevation_gain * 3.28084),
		minutes: Math.round(
			(sport === 'WeightTraining' && typeof raw.elapsed_time === 'number'
				? raw.elapsed_time
				: raw.moving_time) / 60
		)
	};
	return isImportedActivity(activity) ? activity : null;
};

export const mergeActivities = (incoming: ImportedActivity[]) => {
	// Replace the complete sync window so upstream edits and deletions are reflected.
	const unique = new Map<string, ImportedActivity>();
	for (const activity of incoming) unique.set(activity.id, activity);
	return [...unique.values()].sort((a, b) => a.date.localeCompare(b.date));
};
