import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	buildPlan,
	defaultProfile,
	parseBackup,
	profileError,
	suggestTraining,
	resolvePlanProfile,
	recordedTotals,
	treadmillGain
} from './training.ts';

void test('weekday treadmill mode preserves volume, strength, taper, and weekend terrain work', () => {
	const outdoor = { ...defaultProfile('2026-12-09'), weekdayRunMode: 'outdoor' as const };
	const treadmill = { ...outdoor, weekdayRunMode: 'treadmill' as const };
	const outdoorWeeks = buildPlan(outdoor);
	const treadmillWeeks = buildPlan(treadmill);
	assert.deepEqual(
		treadmillWeeks.map(({ miles, gain, strengthSets }) => ({ miles, gain, strengthSets })),
		outdoorWeeks.map(({ miles, gain, strengthSets }) => ({ miles, gain, strengthSets }))
	);
	for (const session of treadmillWeeks
		.flatMap((week) => week.sessions)
		.filter((session) => session.kind === 'run')) {
		const day = new Date(`${session.date}T12:00:00`).getDay();
		if (session.surface === 'treadmill')
			assert.equal(session.title.match(/treadmill/gi)?.length, 1);
		assert.equal(session.surface, day === 0 || day === 6 ? 'outdoor' : 'treadmill');
	}
	const flat = buildPlan({ ...treadmill, treadmillMaxIncline: 0 })[0].sessions.find(
		(session) => session.kind === 'run' && session.gain > 0
	)!;
	assert.match(flat.detail, /machine limit cannot reproduce/);
	assert.match(flat.detail, /do not add mileage/);
});

void test('treadmill ascent estimates use actual belt miles and grade; old backups stay outdoor', () => {
	assert.equal(treadmillGain(1, 10), 525);
	assert.equal(treadmillGain(5, 5), 1318);
	assert.equal(treadmillGain(5, 0), 0);
	assert.equal(treadmillGain(0, 12), 0);
	const profile = defaultProfile('2026-12-09');
	const oldProfile = Object.fromEntries(
		Object.entries(profile).filter(
			([key]) => !['weekdayRunMode', 'treadmillMaxIncline'].includes(key)
		)
	);
	const migrated = parseBackup(JSON.stringify({ version: 1, profile: oldProfile, entries: {} }));
	assert.equal(migrated.profile.weekdayRunMode, 'outdoor');
	assert.equal(migrated.profile.treadmillMaxIncline, 12);
	assert.ok(profileError({ ...profile, treadmillMaxIncline: 31 }));
	const data = {
		version: 1,
		profile,
		entries: {
			'2026-12-09-run': {
				date: '2026-12-09',
				title: 'Treadmill',
				kind: 'run',
				status: 'done',
				miles: 5,
				gain: 1318,
				minutes: 60,

				notes: 'Indoor run',
				surface: 'treadmill',
				treadmillIncline: 5,
				isGainEstimated: true
			}
		}
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
	assert.throws(() =>
		parseBackup(
			JSON.stringify({
				...data,
				entries: { '2026-12-09-run': { ...data.entries['2026-12-09-run'], surface: 'outdoor' } }
			})
		)
	);
});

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
			Math.round(runs.reduce((sum, session) => sum + session.miles, 0) * 10) / 10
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
				![
					'raceName',
					'raceMiles',
					'raceGain',
					'peakGain',
					'growthPercent',
					'runDays',
					'strengthDays',
					'targetMode',
					'goalFocus',
					'peakRunHours',
					'trailPace'
				].includes(key)
		)
	);
	const migrated = parseBackup(JSON.stringify({ version: 1, profile: oldProfile, entries: {} }));
	assert.equal(migrated.profile.raceMiles, 100);
	assert.equal(migrated.profile.raceGain, 18000);
	assert.equal(migrated.profile.weeklyMiles, 25);
	assert.equal(migrated.profile.targetMode, 'manual');
	assert.equal(migrated.profile.strengthDays, 2);
});

void test('seven-day training produces seven runs and seven varied strength sessions without adding mileage', () => {
	const profile = {
		...defaultProfile('2026-12-09'),
		targetMode: 'manual' as const,
		weeklyMiles: 42,
		longestRun: 16,
		runDays: 7,
		strengthDays: 7,
		peakMiles: 70
	};
	const week = buildPlan(profile)[0];
	assert.equal(week.sessions.filter((session) => session.kind === 'run').length, 7);
	assert.equal(week.sessions.filter((session) => session.kind === 'strength').length, 7);
	assert.equal(week.sessions.filter((session) => session.strengthStyle === 'main').length, 2);
	assert.equal(week.sessions.filter((session) => session.strengthStyle === 'support').length, 5);
	assert.equal(week.miles, 42);
	assert.equal(buildPlan({ ...profile, runDays: 5 })[0].miles, 42);
	assert.ok(
		week.sessions
			.filter((session) => session.strengthStyle === 'support')
			.every((session) => session.sets! <= 2)
	);
});

void test('strength frequency is independent of running and still schedules on non-running days', () => {
	for (let strengthDays = 0; strengthDays <= 7; strengthDays++) {
		const week = buildPlan({ ...defaultProfile('2026-12-09'), runDays: 4, strengthDays })[0];
		assert.equal(week.sessions.filter((session) => session.kind === 'run').length, 4);
		assert.equal(
			week.sessions.filter((session) => session.kind === 'strength').length,
			strengthDays
		);
	}
});

void test('suggested targets choose a goal reference without forcing it onto an unsupported baseline', () => {
	const low = suggestTraining(defaultProfile('2026-12-09'))!;
	assert.equal(low.referenceMiles, 80);
	assert.ok(low.peakMiles < low.referenceMiles);
	assert.ok(low.mileageGap > 0);
	const prepared = {
		...defaultProfile('2026-12-09'),
		weeklyMiles: 45,
		weeklyGain: 5000,
		longestRun: 20,
		peakRunHours: 22,
		trailPace: 15,
		runDays: 7,
		strengthDays: 7
	};
	const strong = suggestTraining(prepared)!;
	assert.equal(strong.peakMiles, 80);
	assert.equal(suggestTraining({ ...prepared, goalFocus: 'finish' })!.peakMiles, 60);
	assert.equal(strong.mainStrengthDays, 2);
	assert.equal(strong.supportDays, 5);
	assert.equal(resolvePlanProfile(prepared).peakMiles, 80);
});

void test('available time, manual override, taper, and low-mileage daily training are respected', () => {
	const profile = {
		...defaultProfile('2026-12-09'),
		weeklyMiles: 45,
		longestRun: 20,
		peakRunHours: 10,
		trailPace: 15,
		strengthDays: 7
	};
	assert.ok(suggestTraining(profile)!.peakMiles <= 40);
	assert.equal(
		resolvePlanProfile({ ...profile, targetMode: 'manual', peakMiles: 88 }).peakMiles,
		88
	);
	assert.ok(
		buildPlan(profile)
			.slice(-2)
			.flatMap((week) => week.sessions)
			.every((session) => session.strengthStyle !== 'main')
	);
	const daily = buildPlan({
		...defaultProfile('2026-12-09'),
		weeklyMiles: 5,
		longestRun: 1,
		runDays: 7,
		strengthDays: 7
	})[0];
	assert.equal(daily.sessions.filter((session) => session.kind === 'run').length, 7);
	assert.equal(daily.miles, 5);
	assert.ok(profileError({ ...profile, peakRunHours: 1, trailPace: 40 }));
});

void test('legacy cached workouts become local entries without duplicate mileage or lost notes', () => {
	const activity = {
		id: '123',
		date: '2026-12-09',
		title: 'Trail loop',
		kind: 'run',
		miles: 6,
		gain: 900,
		minutes: 80
	};
	const data = parseBackup(
		JSON.stringify({
			version: 1,
			profile: defaultProfile('2026-12-09'),
			entries: {
				'2026-12-09-run': {
					date: '2026-12-09',
					title: 'Easy trail',
					kind: 'run',
					status: 'done',
					miles: 5,
					gain: 800,
					minutes: 70,

					notes: 'Felt good'
				}
			},
			activities: [activity, activity],
			lastSync: 'old',
			stravaAthleteId: 'old'
		})
	);
	assert.equal(Object.keys(data.entries).length, 1);
	assert.deepEqual(recordedTotals(Object.values(data.entries)), { miles: 6, gain: 900 });
	assert.equal(data.entries['2026-12-09-run'].notes, 'Felt good');
	assert.equal('rpe' in data.entries['2026-12-09-run'], false);
	assert.equal('activities' in data, false);
	assert.equal('stravaAthleteId' in data, false);
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
});

void test('cached workouts preserve unknown effort and orphan notes do not count as training', () => {
	const data = parseBackup(
		JSON.stringify({
			version: 1,
			profile: defaultProfile('2026-12-09'),
			entries: {
				'2026-12-08-run': {
					date: '2026-12-08',
					title: 'Old note',
					kind: 'run',
					status: 'done',
					miles: 10,
					gain: 500,
					minutes: 60,

					notes: 'Keep this note',
					isImportedNote: true
				}
			},
			activities: [
				{
					id: '456',
					date: '2026-12-09',
					title: 'Hike',
					kind: 'hike',
					miles: 4,
					gain: 1200,
					minutes: 90
				}
			]
		})
	);
	assert.equal(data.entries['2026-12-08-run'].isNoteOnly, true);
	assert.equal('isImportedNote' in data.entries['2026-12-08-run'], false);
	assert.equal('rpe' in data.entries['2026-12-09-run'], false);
	assert.deepEqual(recordedTotals(Object.values(data.entries)), { miles: 4, gain: 1200 });
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
});
