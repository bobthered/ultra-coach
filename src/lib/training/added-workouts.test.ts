import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addWorkout, isAddedWorkouts } from './added-workouts.ts';
import {
	defaultProfile,
	parseBackup,
	recordedTotals,
	type TrainingData,
	type Session
} from './training.ts';

const data = (): TrainingData => ({
	version: 1,
	profile: defaultProfile('2026-12-09'),
	entries: {}
});
const strength: Session = {
	id: '2026-12-09-activity-1',
	date: '2026-12-09',
	title: 'Extra strength',
	kind: 'strength',
	workout: 'B',
	sets: 3,
	miles: 0,
	gain: 0,
	detail: 'A full strength session.'
};

void test('added workouts retain strength and running setup through backups without recording target totals', () => {
	const withStrength = addWorkout(data(), strength);
	const run: Session = {
		...strength,
		id: '2026-11-01-activity-1',
		date: '2026-11-01',
		title: 'Extra run',
		kind: 'run',
		workout: undefined,
		sets: undefined,
		surface: 'treadmill',
		activityMode: 'run',
		miles: 4,
		gain: 800,
		plannedMinutes: 50
	};
	const saved = addWorkout(withStrength, run);
	assert.deepEqual(
		parseBackup(JSON.stringify(saved)).addedWorkouts,
		JSON.parse(JSON.stringify(saved.addedWorkouts))
	);
	assert.equal(Object.keys(saved.entries).length, 0);
	assert.equal(recordedTotals(Object.values(saved.entries)).miles, 0);
	assert.equal(saved.addedWorkouts?.[strength.id].workout, 'B');
	assert.equal(saved.addedWorkouts?.[strength.id].sets, 3);
});

void test('multiple added workouts never replace existing sessions, logs or saved guides', () => {
	const first = addWorkout(data(), strength);
	const second = addWorkout(first, strength);
	assert.deepEqual(Object.keys(second.addedWorkouts!), [
		'2026-12-09-activity-1',
		'2026-12-09-activity-2'
	]);
	assert.equal(Object.keys(first.addedWorkouts!).length, 1);
	const withLog = {
		...data(),
		entries: {
			[strength.id]: {
				date: strength.date,
				title: 'Existing log',
				kind: 'strength' as const,
				status: 'done' as const,
				miles: 0,
				gain: 0,
				minutes: 20,
				notes: ''
			}
		}
	};
	assert.equal(
		addWorkout(withLog, strength).addedWorkouts?.['2026-12-09-activity-2'].title,
		strength.title
	);
});

void test('invalid added workout records are rejected and older backups remain readable', () => {
	assert.equal(parseBackup(JSON.stringify(data())).addedWorkouts, undefined);
	for (const changes of [
		{ date: '2026-02-30' },
		{ workout: 'Z' },
		{ sets: 0 },
		{ miles: -1 },
		{ surface: 'invalid' },
		{ plannedMinutes: -1 },
		{ id: '2026-12-09-activity-bad' }
	]) {
		const addedWorkouts = { [strength.id]: { ...strength, ...changes } };
		assert.equal(isAddedWorkouts(addedWorkouts), false);
		assert.throws(() => parseBackup(JSON.stringify({ ...data(), addedWorkouts })));
	}
});
