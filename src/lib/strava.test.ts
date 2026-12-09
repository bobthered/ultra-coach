import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeStravaActivity, mergeActivities } from './strava.ts';
import { recordedTotals, activityBaseline, sessionActivities, type Entry } from './training.ts';
import { seal, unseal } from './server/strava-crypto.ts';
import { randomBytes } from 'node:crypto';

const activity = normalizeStravaActivity({
	id: 123,
	name: 'COROS trail',
	sport_type: 'TrailRun',
	start_date_local: '2026-12-08T23:30:00Z',
	distance: 16093.44,
	total_elevation_gain: 304.8,
	moving_time: 7200
})!;

void test('Strava conversion uses the activity local day and preserves measured units', () => {
	assert.equal(activity.date, '2026-12-08');
	assert.equal(activity.miles, 10);
	assert.equal(activity.gain, 1000);
	assert.equal(activity.minutes, 120);
	assert.equal(activity.kind, 'run');
	assert.equal(normalizeStravaActivity({ id: 'bad' }), null);
	assert.equal(mergeActivities([activity, activity]).length, 1);
	assert.deepEqual(mergeActivities([]), []);
});

void test('imported totals replace overlapping manual mileage without counting duplicates', () => {
	const manual: Entry = {
		date: activity.date,
		title: 'Manual run',
		kind: 'run',
		status: 'done',
		miles: 10,
		gain: 1000,
		minutes: 120,
		rpe: 4,
		notes: 'Keep this note'
	};
	assert.deepEqual(recordedTotals([manual], [activity]), { miles: 10, gain: 1000 });
	assert.equal(manual.notes, 'Keep this note');
	assert.deepEqual(recordedTotals([manual], []), { miles: 10, gain: 1000 });
	assert.equal(
		sessionActivities(
			{
				id: '2026-12-08-run',
				date: activity.date,
				kind: 'run',
				title: 'Hills',
				miles: 8,
				gain: 900,
				detail: ''
			},
			[activity]
		).length,
		1
	);
});

void test('six-week baseline excludes the current partial week and includes empty weeks', () => {
	const recent = activityBaseline(
		[activity, { ...activity, id: 'strava-124', date: '2026-12-01', miles: 60, gain: 6000 }],
		'2026-12-09'
	);
	assert.equal(recent.weeklyMiles, 10);
	assert.equal(recent.weeklyGain, 1000);
	assert.equal(recent.longestRun, 60);
});

void test('session cookies are authenticated, encrypted, and reject tampering or the wrong key', () => {
	const secret = randomBytes(32).toString('base64');
	const value = { accessToken: 'private-access', refreshToken: 'private-refresh' };
	const sealed = seal(value, secret);
	assert.deepEqual(unseal(sealed, secret), value);
	assert.ok(!sealed.includes('private-access'));
	assert.throws(() => unseal(sealed, randomBytes(32).toString('base64')));
	const tampered = Buffer.from(sealed, 'base64url');
	tampered[30] ^= 1;
	assert.throws(() => unseal(tampered.toString('base64url'), secret));
});
