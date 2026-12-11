import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareEndurance, loadHistory, loadWindow, weeklyLoadHistory } from './load-history.ts';
import { isTrainingLoadGoals } from './training-load.ts';
import { addDays, defaultProfile, parseBackup, type Entry } from './training.ts';

const today = '2026-12-11';
const reference = { restingHeartRate: 50, maxHeartRate: 190 };
const entry = (date: string, patch: Partial<Entry> = {}): Entry => ({
	date,
	title: 'Repeat treadmill run',
	kind: 'run',
	status: 'done',
	miles: 5,
	gain: 0,
	minutes: 60,
	averageHeartRate: 145,
	heartRateReference: reference,
	notes: '',
	surface: 'treadmill',
	treadmillIncline: 0,
	...patch
});
const historyEntries = () =>
	Object.fromEntries(
		Array.from({ length: 28 }, (_, index) => [
			`day-${index}`,
			entry(addDays(today, index - 27), { minutes: index >= 21 ? 60 : 30 })
		])
	);

void test('rolling windows use calendar dates inclusively and a full 28-day total divided by four', () => {
	const entries = historyEntries();
	entries.future = entry(addDays(today, 1));
	entries.skipped = entry(today, { status: 'skipped' });
	entries.note = entry(today, { isNoteOnly: true });
	entries.rest = entry(today, { kind: 'rest' });
	const history = loadHistory(entries, today);
	assert.equal(history.recent.total, 671.3);
	assert.equal(history.recent.workouts, 7);
	assert.equal(history.previous.total, 335.3);
	assert.equal(history.month.workouts, 28);
	assert.equal(history.weeklyAverage, 419.3);
	assert.equal(history.changePercent, 100.2);
	assert.equal(history.historyDays, 28);
});

void test('missing HR stays a partial lower bound and does not create a misleading growth percentage', () => {
	const entries = historyEntries();
	entries['day-27'].averageHeartRate = undefined;
	const history = loadHistory(entries, today);
	assert.equal(history.recent.total, 575.4);
	assert.equal(history.recent.isPartial, true);
	assert.equal(history.recent.minutes, 420);
	assert.equal(history.recent.measuredMinutes, 360);
	assert.equal(history.changePercent, null);
	assert.equal(history.month.isPartial, true);
	assert.equal(loadHistory({}, today).recent.total, null);
	assert.equal(loadHistory({ one: entry(today) }, today).weeklyAverage, null);
	assert.equal(loadHistory({ one: entry(today) }, today).changePercent, null);
	assert.equal(
		loadWindow({ zero: entry(today, { averageHeartRate: 50 }) }, today, today, today).total,
		0
	);
});

void test('calendar-week goals have daily linear pace, retain separate weeks, and never count future workouts', () => {
	const goals = { '2026-12-07': 700, '2026-12-14': 350, '2026-11-30': 140 };
	const entries = {
		run: entry(today),
		race: entry('2026-12-06', { kind: 'race' }),
		unknown: entry(today, { averageHeartRate: undefined }),
		future: entry('2026-12-14')
	};
	const series = weeklyLoadHistory(entries, today, today, goals);
	const current = series.at(-1)!;
	assert.equal(current.start, '2026-12-07');
	assert.equal(current.due, 500);
	assert.equal(current.daysDue, 5);
	assert.equal(current.percent, 19.2);
	assert.equal(current.total, 95.9);
	assert.equal(current.isPartial, true);
	assert.equal(series.at(-2)?.goal, 140);
	assert.equal(series.at(-2)?.due, 140);
	assert.equal(series.at(-2)?.total, 95.9);
	const future = weeklyLoadHistory(entries, today, '2026-12-14', goals).at(-1)!;
	assert.equal(future.total, null);
	assert.equal(future.due, 0);
	assert.equal(future.percent, null);
});

void test('load history uses saved HR references and accepts measured work outside the current plan', () => {
	const entries = { outside: entry(today, { kind: 'race' }) };
	assert.equal(
		loadHistory(entries, today, { restingHeartRate: 40, maxHeartRate: 210 }).recent.total,
		95.9
	);
	assert.equal(loadWindow(entries, '2026-12-10', '2026-12-10', today).total, null);
});

void test('per-week goals survive backups while invalid week dates and targets are rejected', () => {
	const data = {
		version: 1,
		profile: defaultProfile(today),
		entries: {},
		trainingLoadGoals: { '2026-12-07': 700, '2026-12-14': 350 }
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)).trainingLoadGoals, data.trainingLoadGoals);
	assert.equal(
		parseBackup(JSON.stringify({ ...data, trainingLoadGoals: undefined })).trainingLoadGoals,
		undefined
	);
	for (const goals of [
		{ '2026-12-08': 500 },
		{ '2026-02-30': 500 },
		{ '2026-12-07': 0 },
		{ '2026-12-07': -5 },
		{ '2026-12-07': 10001 },
		{ '2026-12-07': 10.5 },
		{ '2026-12-07': '500' },
		[]
	]) {
		assert.equal(isTrainingLoadGoals(goals), false);
		assert.throws(() => parseBackup(JSON.stringify({ ...data, trainingLoadGoals: goals })));
	}
});

void test('repeat-session comparisons quantify speed and HR differences without mixing terrain or loads', () => {
	const first = entry('2026-11-20');
	const last = entry(today, { minutes: 50 });
	assert.deepEqual(compareEndurance(first, last), {
		firstPace: 12,
		lastPace: 10,
		speedChange: 20,
		heartRateChange: 0
	});
	assert.equal(compareEndurance(first, { ...last, averageHeartRate: 140 })?.heartRateChange, -5);
	for (const patch of [
		{ treadmillIncline: 5 },
		{ treadmillIncline: undefined },
		{ activityMode: 'ruck' as const, packWeightLb: 40 },
		{ surface: 'outdoor' as const },
		{ miles: 10 },
		{ minutes: 0 },
		{ averageHeartRate: undefined }
	])
		assert.equal(compareEndurance(first, { ...last, ...patch }), null);
});
