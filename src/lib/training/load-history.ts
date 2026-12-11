import { addDays, daysBetween, mondayOf, type Entry, type Week } from './training.ts';
import {
	sessionTrainingLoad,
	type HeartRateSettings,
	type TrainingLoadGoals
} from './training-load.ts';

const round = (value: number) => Math.round(value * 10) / 10;

export const loadWindow = (
	entries: Record<string, Entry>,
	start: string,
	end: string,
	today: string,
	settings?: HeartRateSettings
) => {
	const workouts = Object.values(entries).filter(
		(entry) =>
			entry.status === 'done' &&
			!entry.isNoteOnly &&
			entry.kind !== 'rest' &&
			entry.date >= start &&
			entry.date <= end &&
			entry.date <= today
	);
	const measured = workouts.flatMap((entry) => {
		const load = sessionTrainingLoad(entry, settings);
		return load === null ? [] : [{ entry, load }];
	});
	return {
		total: measured.length ? round(measured.reduce((sum, item) => sum + item.load, 0)) : null,
		workouts: workouts.length,
		measured: measured.length,
		minutes: round(workouts.reduce((sum, entry) => sum + entry.minutes, 0)),
		measuredMinutes: round(measured.reduce((sum, item) => sum + item.entry.minutes, 0)),
		isPartial: measured.length < workouts.length
	};
};

export const loadHistory = (
	entries: Record<string, Entry>,
	today: string,
	settings?: HeartRateSettings
) => {
	const recent = loadWindow(entries, addDays(today, -6), today, today, settings);
	const previous = loadWindow(entries, addDays(today, -13), addDays(today, -7), today, settings);
	const month = loadWindow(entries, addDays(today, -27), today, today, settings);
	const first = Object.values(entries)
		.filter(
			(entry) =>
				entry.status === 'done' && !entry.isNoteOnly && entry.kind !== 'rest' && entry.date <= today
		)
		.map((entry) => entry.date)
		.sort()[0];
	const historyDays = first ? daysBetween(first, today) + 1 : 0;
	const weeklyAverage = historyDays >= 28 && month.total !== null ? round(month.total / 4) : null;
	const changePercent =
		historyDays >= 14 &&
		!recent.isPartial &&
		!previous.isPartial &&
		recent.total !== null &&
		previous.total !== null &&
		previous.total > 0
			? round((recent.total / previous.total - 1) * 100)
			: null;
	return { recent, previous, month, weeklyAverage, historyDays, changePercent };
};

export const weeklyLoadHistory = (
	entries: Record<string, Entry>,
	today: string,
	selectedDate: string,
	goals: TrainingLoadGoals = {},
	settings?: HeartRateSettings,
	plans: Week[] = []
) => {
	const selectedWeek = mondayOf(selectedDate);
	return Array.from({ length: 12 }, (_, index) => {
		const start = addDays(selectedWeek, (index - 11) * 7);
		const end = addDays(start, 6);
		const plan = plans.find((week) => week.start === start);
		const goal = goals[start] ?? plan?.plannedLoad ?? null;
		const goalSource =
			goals[start] !== undefined ? 'override' : plan?.plannedLoad !== undefined ? 'plan' : 'none';
		const daysDue = Math.min(7, Math.max(0, daysBetween(start, today) + 1));
		const due =
			goal === null
				? null
				: goalSource === 'plan'
					? round(
							plan!.sessions
								.filter((session) => session.date <= today)
								.reduce((sum, session) => sum + (session.plannedLoad ?? 0), 0)
						)
					: round((goal * daysDue) / 7);
		const observed = loadWindow(entries, start, end, today, settings);
		return {
			start,
			end,
			...observed,
			goal,
			goalSource,
			due,
			daysDue,
			percent:
				due !== null && due > 0 && observed.total !== null
					? round((observed.total / due) * 100)
					: null
		};
	});
};

export const enduranceSessions = (entries: Record<string, Entry>, today: string) =>
	Object.entries(entries)
		.filter(
			([, entry]) =>
				entry.status === 'done' &&
				!entry.isNoteOnly &&
				(entry.kind === 'run' || entry.kind === 'race') &&
				entry.date <= today &&
				entry.miles > 0 &&
				entry.minutes > 0 &&
				entry.averageHeartRate !== undefined
		)
		.sort(([, a], [, b]) => a.date.localeCompare(b.date));

export const compareEndurance = (first: Entry, last: Entry) => {
	if (
		first.miles <= 0 ||
		last.miles <= 0 ||
		first.minutes <= 0 ||
		last.minutes <= 0 ||
		first.averageHeartRate === undefined ||
		last.averageHeartRate === undefined
	)
		return null;
	const isSameMode =
		first.surface !== undefined &&
		(first.activityMode ?? 'run') === (last.activityMode ?? 'run') &&
		first.surface === last.surface &&
		first.packWeightLb === last.packWeightLb;
	const isSimilarTerrain =
		first.surface === 'treadmill'
			? first.treadmillIncline !== undefined &&
				last.treadmillIncline !== undefined &&
				Math.abs(first.treadmillIncline - last.treadmillIncline) <= 0.1
			: Math.abs(first.gain / first.miles - last.gain / last.miles) <= 10;
	const isSimilarDistance = Math.abs(last.miles / first.miles - 1) <= 0.1;
	if (!isSameMode || !isSimilarTerrain || !isSimilarDistance) return null;
	return {
		firstPace: round(first.minutes / first.miles),
		lastPace: round(last.minutes / last.miles),
		speedChange: round((last.miles / last.minutes / (first.miles / first.minutes) - 1) * 100),
		heartRateChange: last.averageHeartRate - first.averageHeartRate
	};
};
