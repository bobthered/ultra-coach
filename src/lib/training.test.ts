import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPlan, defaultProfile, parseBackup, profileError } from './training.ts';

void test('the April Friday race lands on its actual date and is excluded from weekly training', () => {
	const weeks = buildPlan(defaultProfile('2026-12-09'));
	assert.equal(weeks.length, 20);
	const races = weeks.flatMap((week) => week.sessions).filter((session) => session.kind === 'race');
	assert.equal(races.length, 1);
	assert.equal(races[0].date, '2027-04-23');
	assert.equal(races[0].miles, 100);
	assert.equal(races[0].gain, 18000);
	assert.ok(weeks.at(-1)!.miles < 20);
	assert.ok(
		weeks.flatMap((week) => week.sessions).every((session) => session.date <= '2027-04-23')
	);
});

void test('cutbacks and taper reduce load; the last two weeks contain no loaded strength', () => {
	const weeks = buildPlan(defaultProfile('2026-12-09'));
	for (const week of weeks.filter((item) => item.phase === 'Recovery')) {
		assert.ok(week.miles < weeks[week.index - 1].miles);
		assert.ok(week.gain < weeks[week.index - 1].gain);
		assert.equal(week.strengthSets, 2);
	}
	assert.equal(weeks.at(-3)!.phase, 'Taper');
	assert.ok(weeks.at(-3)!.miles > weeks.at(-2)!.miles);
	assert.ok(weeks.at(-2)!.miles > weeks.at(-1)!.miles);
	assert.ok(
		weeks
			.slice(-2)
			.flatMap((week) => week.sessions)
			.every((session) => session.kind !== 'strength')
	);
});

void test('targets sum to their sessions, IDs stay unique, and low baselines do not force the requested peak', () => {
	const profile = {
		...defaultProfile('2026-12-09'),
		weeklyMiles: 10,
		weeklyGain: 0,
		longestRun: 4,
		peakMiles: 70
	};
	const weeks = buildPlan(profile);
	const ids = weeks.flatMap((week) => week.sessions.map((session) => session.id));
	assert.equal(new Set(ids).size, ids.length);
	assert.ok(Math.max(...weeks.map((week) => week.miles)) < 30);
	for (const week of weeks) {
		const runs = week.sessions.filter((session) => session.kind === 'run');
		assert.equal(
			week.miles,
			runs.reduce((sum, session) => sum + session.miles, 0)
		);
		assert.equal(
			week.gain,
			runs.reduce((sum, session) => sum + session.gain, 0)
		);
		assert.ok(week.sessions.every((session) => session.miles >= 0 && session.gain >= 0));
	}
});

void test('invalid dates, unrealistic inputs, and short builds are rejected', () => {
	const profile = defaultProfile('2026-12-09');
	assert.ok(profileError({ ...profile, raceDate: '2027-02-30' }));
	assert.ok(profileError({ ...profile, weeklyMiles: Number.NaN }));
	assert.ok(profileError({ ...profile, longestRun: 30 }));
	assert.deepEqual(buildPlan({ ...profile, raceDate: '2026-12-20' }), []);
});

void test('backup validation round-trips logs and rejects corrupt records', () => {
	const data = {
		version: 1,
		profile: defaultProfile('2026-12-09'),
		entries: {
			'2026-12-08-run': {
				date: '2026-12-08',
				title: 'Easy run',
				kind: 'run',
				status: 'done',
				miles: 4.2,
				gain: 300,
				minutes: 55,
				rpe: 3,
				notes: 'Felt good'
			}
		}
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
	assert.throws(() => parseBackup('{broken'));
	assert.throws(() => parseBackup(JSON.stringify({ ...data, version: 2 })));
	assert.throws(() => parseBackup(JSON.stringify({ ...data, entries: { bad: {} } })));
	assert.throws(() =>
		parseBackup(
			JSON.stringify({
				...data,
				entries: { '2026-12-08-run': { ...data.entries['2026-12-08-run'], miles: -1 } }
			})
		)
	);
});

void test('goals and frequency change the actual race session and preserve taper before a Monday race', () => {
	const profile = {
		...defaultProfile('2026-12-09'),
		raceName: 'Mountain 50K',
		raceMiles: 31.1,
		raceGain: 6500,
		raceDate: '2027-04-26',
		weeklyMiles: 40,
		weeklyGain: 3500,
		peakMiles: 70,
		longestRun: 16,
		runDays: 4
	};
	const weeks = buildPlan(profile);
	assert.equal(weeks[0].sessions.filter((session) => session.kind === 'run').length, 4);
	assert.equal(weeks[0].miles, 40);
	const race = weeks.flatMap((week) => week.sessions).find((session) => session.kind === 'race')!;
	assert.equal(race.title, 'Mountain 50K');
	assert.equal(race.miles, 31.1);
	assert.equal(race.gain, 6500);
	assert.ok(
		weeks
			.flatMap((week) => week.sessions)
			.filter((session) => session.date >= '2027-04-20' && session.kind === 'run')
			.every((session) => session.miles <= 4)
	);
});

void test('a short recent long run does not become an unbounded midweek workout', () => {
	const weeks = buildPlan({ ...defaultProfile('2026-12-09'), weeklyMiles: 50, longestRun: 5 });
	assert.ok(
		weeks[0].sessions
			.filter((session) => session.kind === 'run')
			.every((session) => session.miles <= 5)
	);
	assert.ok(weeks[0].miles < 50);
});

void test('older saved profiles acquire configurable goal fields without losing logs', () => {
	const profile = defaultProfile('2026-12-09');
	const oldProfile = Object.fromEntries(
		Object.entries(profile).filter(
			([key]) =>
				!['raceName', 'raceMiles', 'raceGain', 'peakGain', 'growthPercent', 'runDays'].includes(key)
		)
	);
	const migrated = parseBackup(JSON.stringify({ version: 1, profile: oldProfile, entries: {} }));
	assert.equal(migrated.profile.raceMiles, 100);
	assert.equal(migrated.profile.raceGain, 18000);
	assert.equal(migrated.profile.weeklyMiles, 25);
});
