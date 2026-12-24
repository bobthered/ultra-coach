import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, defaultProfile, parseBackup, profileError, type Entry } from './training.ts';
import { withPlanLoad, plannedSessionLoad } from './plan-load.ts';
import { planProgress } from './progress.ts';
import { weeklyLoadHistory } from './load-history.ts';
import { workoutSettings } from './strength-settings.ts';

const profile = defaultProfile('2026-12-07');
const weeks = withPlanLoad(buildPlan(profile), profile);
const reference = { restingHeartRate: 50, maxHeartRate: 190 };
const entry = (date: string, patch: Partial<Entry> = {}): Entry => ({
	date,
	title: 'Recorded work',
	kind: 'run',
	status: 'done',
	miles: 3,
	gain: 200,
	minutes: 60,
	averageHeartRate: 145,
	heartRateReference: reference,
	notes: '',
	...patch
});

void test('every plan week and scheduled workout receives a nonnegative load target from its duration and HR intensity', () => {
	for (const week of weeks) {
		assert.equal(
			week.plannedLoad,
			Math.round(week.sessions.reduce((sum, session) => sum + session.plannedLoad!, 0) * 10) / 10
		);
		assert.ok(week.plannedLoad > 0);
		for (const session of week.sessions) {
			assert.ok(Number.isFinite(session.plannedLoad));
			if (session.kind === 'rest') assert.equal(session.plannedLoad, 0);
			else assert.ok(session.plannedLoad! > 0);
		}
	}
	const run = weeks[0].sessions.find((session) => session.kind === 'run')!;
	const minutes = run.miles * profile.trailPace;
	assert.equal(
		run.plannedLoad,
		Math.round(minutes * 0.55 * 0.64 * Math.exp(1.92 * 0.55) * 10) / 10
	);
	assert.ok(weeks[3].plannedLoad! < weeks[2].plannedLoad!);
	assert.ok(weeks.at(-1)!.sessions.find((session) => session.kind === 'race')!.plannedLoad! > 0);
});

void test('strength load includes custom reps and carry seconds on each side in every round', () => {
	const session = weeks[0].sessions.find((item) => item.workout === 'A')!;
	const settings = {
		A: { ...workoutSettings(undefined, 'A'), targets: { 'Goblet squat': 11, 'Suitcase carry': 50 } }
	};
	const changed = plannedSessionLoad(session, profile, settings);
	// Five extra reps at four seconds each, plus twenty extra seconds on each side.
	assert.equal(changed.plannedMinutes, session.plannedMinutes! + session.sets!);
	assert.ok(changed.plannedLoad > session.plannedLoad!);
});

void test('pace, expected intensity, and strength rounds/rest change estimated load without inventing actual HR', () => {
	const run = weeks[0].sessions.find((session) => session.kind === 'run')!;
	assert.ok(plannedSessionLoad(run, { ...profile, trailPace: 20 }).plannedLoad > run.plannedLoad!);
	assert.ok(
		plannedSessionLoad(run, { ...profile, plannedRunHrr: 65 }).plannedLoad > run.plannedLoad!
	);
	const settings = {
		A: { ...workoutSettings(undefined, 'A'), rounds: 4, restExerciseSeconds: 180 }
	};
	const changed = withPlanLoad(buildPlan(profile), profile, settings);
	assert.equal(changed[0].sessions.find((session) => session.workout === 'A')?.sets, 4);
	assert.ok(changed[0].plannedLoad! > weeks[0].plannedLoad!);
	assert.equal(
		profileError({ ...profile, plannedRunHrr: 100 }),
		'Planned HR intensity must be 10–90% of heart-rate reserve.'
	);
	const data = {
		version: 1,
		profile: { ...profile, plannedRunHrr: 60, plannedStrengthHrr: 45 },
		entries: {}
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)).profile, data.profile);
});

void test('auto load targets are due by scheduled session and stay consistent between history and progress', () => {
	const today = '2026-12-08';
	const planned = weeks[0].sessions
		.filter((session) => session.date <= today)
		.reduce((sum, session) => sum + session.plannedLoad!, 0);
	const progress = planProgress(weeks, {}, today, 'load')[0];
	const history = weeklyLoadHistory({}, today, today, {}, undefined, weeks).at(-1)!;
	assert.equal(progress.planned, Math.round(planned * 10) / 10);
	assert.equal(history.due, progress.planned);
	assert.equal(history.goal, progress.fullPlanned);
	assert.equal(history.goalSource, 'plan');
	assert.equal(planProgress(weeks, {}, today, 'load')[1].percent, null);
	assert.equal(planProgress(weeks, {}, today, 'overall')[1].percent, null);
});

void test('manual weekly overrides take priority and restore the scheduled plan when removed', () => {
	const overrides = { '2026-12-07': 700 };
	const changed = withPlanLoad(buildPlan(profile), profile, undefined, overrides);
	assert.equal(changed[0].plannedLoad, 700);
	assert.equal(planProgress(changed, {}, '2026-12-11', 'load')[0].planned, 500);
	assert.equal(
		weeklyLoadHistory({}, '2026-12-11', '2026-12-11', overrides, undefined, changed).at(-1)?.due,
		500
	);
	assert.equal(withPlanLoad(buildPlan(profile), profile)[0].plannedLoad, weeks[0].plannedLoad);
});

void test('missing measured HR never becomes zero adherence or inflates Overall completion', () => {
	const logs = {
		measured: entry('2026-12-08'),
		unknown: entry('2026-12-08', { kind: 'strength', averageHeartRate: undefined })
	};
	const load = planProgress(weeks, logs, '2026-12-08', 'load')[0];
	assert.equal(load.actual, 95.9);
	assert.equal(load.isPartial, true);
	assert.equal(load.percent, null);
	const overall = planProgress(weeks, logs, '2026-12-08', 'overall')[0];
	assert.equal(overall.percent, null);
	assert.equal(overall.actual, null);
	assert.equal(overall.components?.length, 4);
	assert.equal(planProgress(weeks, {}, '2026-12-08', 'overall')[0].percent, 0);
});
