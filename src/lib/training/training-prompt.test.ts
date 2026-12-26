import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitFixture } from '../../../tests/fixtures/fit.ts';
import { decodeFitActivity } from './fit-import.ts';
import { fitSnapshot, trainingPrompt } from './training-prompt.ts';
import { buildPlan, defaultProfile, type Entry, type TrainingData } from './training.ts';
import { withPlanLoad } from './plan-load.ts';
import { beginGuide, createGuide, completeGuideSet, recordGuidedWorkout } from './guided.ts';
import { routineSession } from './routines.ts';

const profile = defaultProfile('2026-12-07');
const weeks = withPlanLoad(buildPlan(profile), profile, undefined, { '2026-12-07': 700 });
const entry: Entry = {
	date: '2026-12-08',
	title: 'Hill ruck',
	kind: 'run',
	activityMode: 'ruck',
	packWeightLb: 40,
	status: 'done',
	miles: 4,
	gain: 1200,
	minutes: 60,
	notes: 'Steady climb'
};
const data: TrainingData = {
	version: 1,
	profile,
	entries: {
		ruck: entry,
		skipped: { ...entry, status: 'skipped' },
		note: { ...entry, isNoteOnly: true },
		prior: { ...entry, date: '2026-12-02' },
		future: { ...entry, date: '2026-12-09', notes: 'exclude this' }
	}
};
void test('prompt uses daily targets, includes all weeks and respects missing HR, notes and future dates', () => {
	const prompt = trainingPrompt(data, weeks, '2026-12-08');
	assert.ok(prompt.includes(weeks.at(-1)!.sessions.at(-1)!.id));
	assert.ok(prompt.includes('"packWeightLb":40'));
	assert.ok(prompt.includes('"id":"prior"'));
	assert.ok(!prompt.includes('exclude this'));
	const report = JSON.parse(prompt.slice(prompt.indexOf('{"asOf"'))) as {
		plan: { metrics: { load: number[] }; sessions: unknown[] }[];
		planToDate: { miles: { actual: number; due: number }; load: { isPartial: boolean } };
		journal: unknown[];
	};
	assert.equal(report.journal.length, 4);
	assert.equal(report.plan.length, weeks.length);
	assert.equal(report.plan[0].metrics.load[1], 200);
	assert.equal(report.plan[1].metrics.load[1], 0);
	assert.equal(report.planToDate.miles.actual, 4);
	assert.equal(
		report.planToDate.miles.due,
		weeks[0].sessions
			.filter((s) => s.kind === 'run' && s.date <= entry.date)
			.reduce((sum, s) => sum + s.miles, 0)
	);
	assert.ok(report.planToDate.load.isPartial);
});
void test('prompt preserves every guided exercise, weights and notes without duplicating an auto-log', () => {
	const session = routineSession(
		{
			id: 'routine-test',
			name: 'Hills',
			format: 'circuit',
			rounds: 1,
			restSeconds: 0,
			exerciseRestSeconds: 0,
			weightUnit: 'lb',
			movements: [{ name: 'Swing', mode: 'reps', target: 12, isPerSide: false, weight: 35 }]
		},
		entry.date
	);
	const saved = recordGuidedWorkout(
		data,
		completeGuideSet(beginGuide(createGuide(session, 0), 0), 10000)
	);
	const prompt = trainingPrompt(saved, weeks, entry.date);
	assert.ok(prompt.includes('["Swing",1,"both","reps",12,12,35,"lb",false'));
	assert.ok(!prompt.includes('"unfinishedGuide"'));
});
void test('FIT metrics survive export without location, filename, or checksum and missing files are marked', async () => {
	const fit = await decodeFitActivity(
		fitFixture({ totalCalories: 280, startPositionLat: 12345678 }),
		'private.fit'
	);
	const imported = { ...data, entries: { fit: fit.entry } };
	const prompt = trainingPrompt(
		imported,
		weeks,
		'2026-12-10',
		new Map([[fit.source.checksum, fitSnapshot(fit)]])
	);
	assert.ok(prompt.includes('"totalCalories":280'));
	assert.ok(prompt.includes('"cadence":[80,82]'));
	for (const value of ['private.fit', 'startPositionLat', fit.source.checksum])
		assert.ok(!prompt.includes(value));
	assert.ok(trainingPrompt(imported, weeks, '2026-12-10').includes('Original FIT unavailable'));
});
