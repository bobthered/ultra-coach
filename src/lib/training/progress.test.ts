import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planProgress, progressCategory } from './progress.ts';
import {
	addDays,
	buildPlan,
	defaultProfile,
	type Entry,
	type Session,
	type Week
} from './training.ts';

const weeks = buildPlan({ ...defaultProfile('2026-12-07'), startDate: '2026-12-07' });
void test('progress categories have continuous boundaries and leave missing targets unclassified', () => {
	for (const [percent, expected] of [
		[0, 'Decreasing'],
		[49.999, 'Decreasing'],
		[50, 'Resuming/Performance'],
		[79.999, 'Resuming/Performance'],
		[80, 'Maintaining'],
		[99.999, 'Maintaining'],
		[100, 'Optimized'],
		[149, 'Optimized'],
		[149.999, 'Optimized'],
		[150, 'Excessive'],
		[151, 'Excessive'],
		[500, 'Excessive']
	] as const)
		assert.equal(progressCategory(percent)?.label, expected);
	for (const missing of [null, NaN, Infinity, -1]) assert.equal(progressCategory(missing), null);
});
const log = (date: string, patch: Partial<Entry> = {}): Entry => ({
	date,
	title: 'Training',
	kind: 'run',
	status: 'done',
	miles: 10,
	gain: 500,
	minutes: 90,

	notes: '',
	...patch
});

void test('weekly adherence uses actual logs and leaves future weeks blank', () => {
	const entries = {
		run: log('2026-12-08'),
		treadmill: log('2026-12-09', {
			miles: 5,
			gain: 250,
			surface: 'treadmill',
			isGainEstimated: true
		}),
		skipped: log('2026-12-10', { status: 'skipped' }),
		note: log('2026-12-10', { isNoteOnly: true }),
		other: log('2026-12-10', { kind: 'other' }),
		race: log('2026-12-10', { kind: 'race', miles: 100 }),
		futureDay: log('2026-12-11'),
		futureWeek: log('2026-12-15'),
		beforePlan: log('2026-12-06')
	};
	const miles = planProgress(weeks, entries, '2026-12-10', 'miles');
	assert.equal(miles[0].actual, 15);
	assert.equal(miles[0].percent, (15 / miles[0].planned) * 100);
	assert.ok(miles[0].planned < miles[0].fullPlanned);
	assert.equal(miles[1].actual, null);
	assert.equal(miles[1].percent, null);
	assert.equal(planProgress(weeks, entries, '2026-12-10', 'gain')[0].actual, 750);
	assert.equal(planProgress(weeks, {}, '2026-12-06', 'miles')[0].actual, null);
	assert.equal(planProgress(weeks, {}, '2026-12-15', 'miles')[0].percent, 0);
});

void test('strength compares completed sessions and percentages are not capped at 100', () => {
	const entries = {
		a: log('2026-12-08', { kind: 'strength' }),
		b: log('2026-12-09', { kind: 'strength' }),
		c: log('2026-12-10', { kind: 'strength' })
	};
	const strength = planProgress(weeks, entries, '2026-12-10', 'strength')[0];
	assert.equal(strength.planned, 2);
	assert.equal(strength.actual, 3);
	assert.equal(strength.percent, 150);
	const zero = planProgress(
		[
			{
				...weeks[0],
				gain: 0,
				sessions: weeks[0].sessions.map((session) => ({ ...session, gain: 0 }))
			}
		],
		{ run: log('2026-12-08') },
		'2026-12-10',
		'gain'
	)[0];
	assert.equal(zero.actual, 500);
	assert.equal(zero.percent, null);
});

const session = (
	day: number,
	miles: number,
	gain: number,
	kind: Session['kind'] = 'run'
): Session => ({
	id: `${day}-${kind}`,
	date: addDays('2026-12-07', day),
	title: 'Scheduled training',
	kind,
	miles,
	gain,
	detail: ''
});
const scheduledWeek: Week = {
	index: 0,
	start: '2026-12-07',
	phase: 'Build',
	miles: 35,
	gain: 1800,
	strengthSets: 2,
	focus: '',
	sessions: [
		session(0, 5, 200),
		session(1, 0, 0, 'strength'),
		session(2, 10, 600),
		session(3, 0, 0, 'strength'),
		session(5, 20, 1000),
		session(6, 0, 0, 'rest')
	]
};

void test('day one is 100% after the scheduled 5 miles, not 5 out of the full 35', () => {
	const entries = { run: log('2026-12-07', { miles: 5, gain: 200 }) };
	const dayOne = planProgress([scheduledWeek], entries, '2026-12-07', 'miles')[0];
	assert.equal(dayOne.planned, 5);
	assert.equal(dayOne.fullPlanned, 35);
	assert.equal(dayOne.percent, 100);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-08', 'miles')[0].planned, 5);
	const dayThree = planProgress([scheduledWeek], entries, '2026-12-09', 'miles')[0];
	assert.equal(dayThree.planned, 15);
	assert.ok(Math.abs((dayThree.percent ?? 0) - 100 / 3) < 1e-10);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-09', 'gain')[0].planned, 800);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-13', 'miles')[0].planned, 35);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-14', 'miles')[0].planned, 35);
});

void test('strength uses only sessions due so far and handles days with no target', () => {
	const entries = { lift: log('2026-12-08', { kind: 'strength' }) };
	const before = planProgress([scheduledWeek], entries, '2026-12-07', 'strength')[0];
	assert.equal(before.planned, 0);
	assert.equal(before.fullPlanned, 2);
	assert.equal(before.percent, null);
	assert.equal(before.actual, 0);
	const firstLift = planProgress([scheduledWeek], entries, '2026-12-08', 'strength')[0];
	assert.equal(firstLift.planned, 1);
	assert.equal(firstLift.percent, 100);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-09', 'strength')[0].planned, 1);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-10', 'strength')[0].percent, 50);
});

void test('race-day distance and logs after the end of the plan do not inflate training adherence', () => {
	const entries = {
		race: log('2027-04-23', { kind: 'race', miles: 100 }),
		afterRace: log('2027-04-24'),
		training: log('2027-04-22', { miles: 2 })
	};
	const points = planProgress(weeks, entries, '2027-04-25', 'miles');
	assert.equal(points.at(-1)?.actual, 2);
});

void test('overall multiplies uncapped ratios for due metrics and a missed target gives zero', () => {
	const entries = { run: log('2026-12-07', { miles: 30, gain: 800 }) };
	const overall = planProgress([scheduledWeek], entries, '2026-12-10', 'overall')[0];
	assert.equal(overall.percent, 0);
	const logs = { ...entries, lift: log('2026-12-08', { kind: 'strength' }) };
	// 200% mileage × 100% climbing × 50% strength.
	assert.equal(planProgress([scheduledWeek], logs, '2026-12-10', 'overall')[0].percent, 100);
	// Only one lift is due on Wednesday.
	assert.equal(planProgress([scheduledWeek], logs, '2026-12-09', 'overall')[0].percent, 200);
	assert.equal(overall.components?.[0].progress.percent, 200);
	assert.equal(overall.components?.[2].progress.percent, 0);
	assert.equal(planProgress([scheduledWeek], entries, '2026-12-06', 'overall')[0].percent, null);
	assert.equal(planProgress([scheduledWeek], {}, '2026-12-10', 'overall')[0].percent, 0);
});

void test('rucking contributes actual distance and ascent, not a completed strength session', () => {
	const entries = {
		ruck: log('2026-12-07', {
			miles: 5,
			gain: 200,
			activityMode: 'ruck' as const,
			packWeightLb: 40
		})
	};
	const firstDay = planProgress([scheduledWeek], entries, '2026-12-07', 'overall')[0];
	assert.equal(firstDay.percent, 100);
	assert.equal(firstDay.components?.[2].progress.percent, null);
	const secondDay = planProgress([scheduledWeek], entries, '2026-12-08', 'overall')[0];
	assert.equal(secondDay.percent, 0);
});
