import { isRoutineSession } from './routines.ts';
import { dateKey, parseDate, type Entry, type Session, type TrainingData } from './training.ts';

export const isAddedWorkouts = (value: unknown): value is Record<string, Session> => {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	return Object.entries(value).every(([id, candidate]) => {
		if (!candidate || typeof candidate !== 'object') return false;
		const session = candidate as Session;
		const isRange = (number: unknown, maximum: number): number is number =>
			typeof number === 'number' && Number.isFinite(number) && number >= 0 && number <= maximum;
		return (
			/^\d{4}-\d{2}-\d{2}-activity-\d+$/.test(id) &&
			session.id === id &&
			typeof session.date === 'string' &&
			/^\d{4}-\d{2}-\d{2}$/.test(session.date) &&
			dateKey(parseDate(session.date)) === session.date &&
			id.startsWith(`${session.date}-`) &&
			typeof session.title === 'string' &&
			session.title.trim().length > 0 &&
			session.title.length <= 100 &&
			typeof session.detail === 'string' &&
			session.detail.length <= 4000 &&
			['run', 'strength', 'race', 'other'].includes(session.kind) &&
			isRange(session.miles, 200) &&
			isRange(session.gain, 100000) &&
			(session.surface === undefined || ['outdoor', 'treadmill'].includes(session.surface)) &&
			(session.activityMode === undefined ||
				(session.kind === 'run' && ['run', 'walk', 'ruck'].includes(session.activityMode))) &&
			(session.workout === undefined ||
				(session.kind === 'strength' && /^[A-G]$/.test(session.workout))) &&
			(session.routine !== undefined
				? isRoutineSession(session)
				: session.sets === undefined ||
					(Number.isInteger(session.sets) && session.sets >= 1 && session.sets <= 10)) &&
			(session.plannedMinutes === undefined || isRange(session.plannedMinutes, 10000)) &&
			(session.strengthStyle === undefined || ['main', 'support'].includes(session.strengthStyle))
		);
	});
};

export const prepareWorkout = (data: TrainingData, session: Session): Session => {
	let stamp = Number(session.id.split('-').at(-1));
	let id = session.id;
	while (data.entries[id] || data.addedWorkouts?.[id] || data.guidedDraft?.session.id === id)
		id = `${session.date}-activity-${++stamp}`;
	const prepared = { ...session, id };
	if (!isAddedWorkouts({ [id]: prepared }))
		throw new Error('Enter a valid workout date and setup.');
	return prepared;
};
export const addWorkout = (data: TrainingData, session: Session): TrainingData => {
	const prepared = prepareWorkout(data, session);
	return { ...data, addedWorkouts: { ...data.addedWorkouts, [prepared.id]: prepared } };
};

export const removeFromDay = (data: TrainingData, id: string): TrainingData => {
	if (!data.addedWorkouts?.[id] || data.entries[id]) return data;
	const addedWorkouts = { ...data.addedWorkouts };
	delete addedWorkouts[id];
	return { ...data, addedWorkouts };
};

export const recordedSession = (id: string, entry: Entry): Session => ({
	id,
	date: entry.date,
	title: entry.title,
	kind: entry.kind,
	miles: entry.miles,
	gain: entry.gain,
	detail: 'Additional recorded workout.',
	...(entry.surface ? { surface: entry.surface } : {}),
	...(entry.activityMode ? { activityMode: entry.activityMode } : {}),
	...(entry.guided && entry.guided.workout !== 'custom'
		? { workout: entry.guided.workout as Session['workout'], sets: entry.guided.rounds ?? 2 }
		: {})
});
