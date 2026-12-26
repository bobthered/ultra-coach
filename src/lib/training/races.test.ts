import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultProfile, parseBackup, type TrainingData } from './training.ts';
import { currentRace, finishSetup, intersects, raceList, selectRace } from './races.ts';
const profile = { ...defaultProfile('2026-12-07'), isConfirmed: true };
const original: TrainingData = {
	version: 1,
	profile,
	entries: {
		'2026-12-08-run': {
			date: '2026-12-08',
			kind: 'run',
			title: 'Hills',
			status: 'done',
			miles: 5,
			gain: 250,
			minutes: 60,
			notes: 'Keep this'
		}
	},
	trainingLoadGoals: { '2026-12-07': 250 },
	heartRateSettings: { restingHeartRate: 55, maxHeartRate: 179 }
};
void test('v1 plans survive overlapping and sequential plans, duplication and backup restore', () => {
	const first = parseBackup(JSON.stringify(original));
	const second = finishSetup(
		first,
		{ ...profile, startDate: '2026-12-14', raceName: 'Second' },
		first.heartRateSettings,
		'second',
		currentRace(first)
	);
	assert.ok(intersects(first.profile, second.profile));
	assert.equal(second.trainingLoadGoals?.['2026-12-14'], 250);
	const third = finishSetup(
		second,
		{ ...profile, raceName: 'Autumn', startDate: '2027-05-01', raceDate: '2027-10-01' },
		second.heartRateSettings,
		'third'
	);
	assert.equal(third.trainingLoadGoals, undefined);
	assert.ok(!intersects(third.profile, first.profile));
	const restored = parseBackup(JSON.stringify(third));
	assert.equal(raceList(restored).length, 3);
	const previous = selectRace(restored, 'original');
	assert.deepEqual(previous.entries, first.entries);
	assert.deepEqual(previous.trainingLoadGoals, first.trainingLoadGoals);
	assert.deepEqual(previous.heartRateSettings, first.heartRateSettings);
	assert.equal(selectRace(previous, 'second').profile.raceName, 'Second');
	assert.equal(raceList(finishSetup(previous, previous.profile, undefined)).length, 3);
});
void test('invalid profiles and duplicate race identifiers cannot replace a valid backup', () => {
	const race = currentRace(original);
	for (const other of [race, { ...race, id: 'second', profile: { ...profile, raceMiles: -1 } }]) {
		assert.throws(() => parseBackup(JSON.stringify({ ...original, otherRaces: [other] })));
	}
});
