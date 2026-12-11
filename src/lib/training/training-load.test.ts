import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activitySummary, sessionTrainingLoad, isHeartRateSettings } from './training-load.ts';
import { defaultProfile, parseBackup, type Entry, type TrainingData } from './training.ts';

const reference = { restingHeartRate: 50, maxHeartRate: 190 };
const ruck: Entry = {
	date: '2026-12-11',
	title: 'Loaded incline walk',
	kind: 'run',
	activityMode: 'ruck',
	packWeightLb: 40,
	status: 'done',
	miles: 3,
	gain: 1200,
	minutes: 60,
	averageHeartRate: 145,
	heartRateReference: reference,
	notes: '',
	surface: 'treadmill',
	treadmillIncline: 8,
	isGainEstimated: true
};
const data: TrainingData = {
	version: 1,
	profile: defaultProfile('2026-12-07'),
	heartRateSettings: reference,
	entries: { '2026-12-11-activity-1': ruck }
};

void test('Banister TRIMP matches a hand-calculated example and increases with HR and duration', () => {
	// HR reserve = (145 - 50) / (190 - 50) = 95/140.
	const expected = Math.round(60 * (95 / 140) * 0.64 * Math.exp(1.92 * (95 / 140)) * 10) / 10;
	assert.equal(sessionTrainingLoad(ruck), expected);
	assert.ok(sessionTrainingLoad({ ...ruck, averageHeartRate: 155 })! > expected);
	assert.equal(
		sessionTrainingLoad({ ...ruck, minutes: 120 }),
		Math.round(120 * (95 / 140) * 0.64 * Math.exp(1.92 * (95 / 140)) * 10) / 10
	);
	assert.equal(sessionTrainingLoad({ ...ruck, packWeightLb: 20 } as Entry), expected);
	assert.equal(sessionTrainingLoad({ ...ruck, averageHeartRate: 50 }), 0);
	assert.match(activitySummary(ruck), /40 lb pack.*145 bpm.*TRIMP/);
	assert.equal(ruck.miles, 3);
	assert.equal(ruck.gain, 1200);
});

void test('missing or invalid HR, references, duration, notes and skipped work never infer load', () => {
	for (const patch of [
		{ averageHeartRate: undefined },
		{ averageHeartRate: NaN },
		{ averageHeartRate: 144.5 },
		{ averageHeartRate: 49 },
		{ averageHeartRate: 191 },
		{ minutes: 0 },
		{ minutes: NaN },
		{ status: 'skipped' as const },
		{ isNoteOnly: true },
		{ heartRateReference: undefined }
	])
		assert.equal(sessionTrainingLoad({ ...ruck, ...patch }), null);
	assert.equal(
		sessionTrainingLoad({ ...ruck, heartRateReference: undefined }, reference),
		sessionTrainingLoad(ruck)
	);
	assert.equal(isHeartRateSettings({ restingHeartRate: 100, maxHeartRate: 100 }), false);
	assert.equal(isHeartRateSettings({ restingHeartRate: 24, maxHeartRate: 190 }), false);
	assert.equal(isHeartRateSettings({ restingHeartRate: 50, maxHeartRate: 251 }), false);
	assert.equal(isHeartRateSettings({ restingHeartRate: 50.5, maxHeartRate: 190 }), false);
});

void test('saved HR references keep historical load stable and survive backup roundtrips', () => {
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
	assert.equal(
		sessionTrainingLoad(ruck, { restingHeartRate: 40, maxHeartRate: 200 }),
		sessionTrainingLoad(ruck)
	);
	for (const patch of [
		{ averageHeartRate: 29 },
		{ averageHeartRate: 251 },
		{ averageHeartRate: 140.5 },
		{ averageHeartRate: '145' },
		{ heartRateReference: { restingHeartRate: 100, maxHeartRate: 90 } },
		{ packWeightLb: 0 },
		{ packWeightLb: 301 },
		{ packWeightLb: undefined },
		{ activityMode: 'walk' },
		{ activityMode: 'invalid' }
	])
		assert.throws(() =>
			parseBackup(
				JSON.stringify({ ...data, entries: { '2026-12-11-activity-1': { ...ruck, ...patch } } })
			)
		);
	assert.throws(() =>
		parseBackup(
			JSON.stringify({ ...data, heartRateSettings: { restingHeartRate: 100, maxHeartRate: 90 } })
		)
	);
});

void test('legacy logs import without effort ratings and do not gain fabricated HR load', () => {
	const legacy = { ...ruck, rpe: 7, averageHeartRate: undefined, heartRateReference: undefined };
	const restored = parseBackup(
		JSON.stringify({
			...data,
			heartRateSettings: undefined,
			entries: { '2026-12-11-activity-1': legacy }
		})
	);
	const entry = restored.entries['2026-12-11-activity-1'];
	assert.equal('rpe' in entry, false);
	assert.equal(entry.averageHeartRate, undefined);
	assert.equal(sessionTrainingLoad(entry), null);
	assert.equal(entry.minutes, 60);
	assert.equal(entry.packWeightLb, 40);
});
