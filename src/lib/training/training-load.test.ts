import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activitySummary, sessionTrainingLoad } from './training-load.ts';
import { defaultProfile, parseBackup, type Entry, type TrainingData } from './training.ts';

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
	rpe: 6,
	notes: '',
	surface: 'treadmill',
	treadmillIncline: 8,
	isGainEstimated: true
};

void test('ruck effort is quantified with session-RPE without inflating distance or doubling load for the pack', () => {
	assert.equal(sessionTrainingLoad(ruck), 360);
	assert.equal(sessionTrainingLoad({ ...ruck, rpe: 3 }), 180);
	assert.equal(sessionTrainingLoad({ ...ruck, packWeightLb: 20 } as Entry), 360);
	assert.match(activitySummary(ruck), /40 lb pack.*360 AU/);
	assert.equal(ruck.miles, 3);
	assert.equal(ruck.gain, 1200);
});

void test('missing effort, skipped sessions, notes, and incomplete input have no inferred load', () => {
	for (const entry of [
		{ ...ruck, rpe: null },
		{ ...ruck, status: 'skipped' as const },
		{ ...ruck, isNoteOnly: true },
		{ ...ruck, minutes: 0 },
		{ ...ruck, minutes: NaN },
		{ ...ruck, rpe: 0 },
		{ ...ruck, rpe: 11 }
	])
		assert.equal(sessionTrainingLoad(entry), null);
});

void test('ruck mode, pack weight, and incline survive backups while older logs remain readable', () => {
	const data: TrainingData = {
		version: 1,
		profile: defaultProfile('2026-12-07'),
		entries: { '2026-12-11-activity-1': ruck }
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)).entries['2026-12-11-activity-1'], ruck);
	const legacy = { ...ruck };
	delete legacy.activityMode;
	delete legacy.packWeightLb;
	assert.equal(
		parseBackup(JSON.stringify({ ...data, entries: { '2026-12-11-run': legacy } })).entries[
			'2026-12-11-run'
		].miles,
		3
	);
	for (const patch of [
		{ packWeightLb: 0 },
		{ packWeightLb: -1 },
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
});
