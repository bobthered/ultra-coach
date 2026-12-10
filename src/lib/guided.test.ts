import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { strengthWorkouts } from './strength.ts';
import { buildPlan, defaultProfile, parseBackup, type Session } from './training.ts';
import {
	completeGuideSet,
	createGuide,
	exerciseFormat,
	exerciseSlug,
	guideRemaining,
	guideSteps,
	isGuidedDraft,
	nextGuideSet,
	pauseGuideTimer,
	startGuideTimer,
	summarizeGuide
} from './guided.ts';

const session = (workout: Session['workout'] = 'A'): Session => ({
	id: `2026-12-08-strength${workout}`,
	date: '2026-12-08',
	kind: 'strength',
	title: 'Kettlebell session',
	detail: 'Strength',
	miles: 0,
	gain: 0,
	workout,
	sets: 1
});

void test('catalogue doses become rep counts, timed holds, and separate left/right sets', () => {
	assert.deepEqual(exerciseFormat('30–45 sec / side'), {
		mode: 'time',
		target: 30,
		maximum: 45,
		isPerSide: true
	});
	assert.deepEqual(exerciseFormat('6–8 reps'), {
		mode: 'reps',
		target: 6,
		maximum: 8,
		isPerSide: false
	});
	const steps = guideSteps(session());
	assert.equal(steps.length, 8);
	assert.deepEqual(
		steps.slice(1, 3).map((step) => step.side),
		['left', 'right']
	);
	assert.equal(steps.at(-1)?.mode, 'time');
	assert.equal(new Set(steps.map((step) => step.key)).size, steps.length);
	for (const week of buildPlan({ ...defaultProfile('2026-12-07'), strengthDays: 7 })) {
		for (const strength of week.sessions.filter((item) => item.kind === 'strength')) {
			assert.ok(isGuidedDraft(createGuide(strength)));
		}
	}
});

void test('reps require their target; sides get transition rest and skipped work stays explicit', () => {
	let draft = createGuide(session(), 1000);
	assert.throws(() => completeGuideSet(draft, 2000), /Finish the target/);
	draft = completeGuideSet({ ...draft, reps: 7 }, 2000);
	assert.equal(draft.records[0].actual, 7);
	assert.equal(draft.phase, 'rest');
	assert.equal(guideRemaining(draft, 3000), 89_000);
	draft = completeGuideSet({ ...nextGuideSet(draft), reps: 6 }, 4000);
	assert.equal(draft.records[1].side, 'left');
	assert.equal(draft.remainingMs, 10_000);
	draft = completeGuideSet(nextGuideSet(draft), 5000, true);
	assert.equal(draft.records[2].side, 'right');
	assert.equal(draft.records[2].isSkipped, true);
	assert.equal(draft.records[2].actual, 0);
	assert.equal(draft.remainingMs, 90_000);
});

void test('timers use deadlines across backgrounding, pause correctly, and require confirmation', () => {
	let draft = { ...createGuide(session(), 1000), restSeconds: 0 };
	while (guideSteps(draft.session)[draft.step].mode !== 'time')
		draft = completeGuideSet(draft, 1000, true);
	const startingStep = draft.step;
	assert.throws(() => completeGuideSet(draft, 100000), /Finish the target/);
	draft = startGuideTimer(draft, 2000);
	const remaining = guideRemaining(draft, 7000);
	draft = pauseGuideTimer(draft, 7000);
	assert.equal(guideRemaining(draft, 90000), remaining);
	draft = startGuideTimer(draft, 100000);
	assert.equal(guideRemaining(draft, 200000), 0);
	assert.equal(draft.step, startingStep);
	draft = completeGuideSet(draft, 200000);
	assert.equal(draft.records.at(-1)?.actual, 30);
	assert.equal(draft.step, startingStep + 1);
});

void test('review, structured logs, and paused drafts survive validated backup round trips', () => {
	const profile = defaultProfile('2026-12-07');
	let draft = { ...createGuide(session(), 1000), restSeconds: 0 };
	while (draft.phase !== 'review') {
		const step = guideSteps(draft.session)[draft.step];
		draft =
			step.mode === 'reps'
				? completeGuideSet({ ...draft, reps: step.target }, 2000)
				: completeGuideSet(startGuideTimer(draft, 2000), 100000);
	}
	assert.ok(isGuidedDraft(draft));
	const summary = summarizeGuide(draft, 100000);
	const data = {
		version: 1,
		profile,
		entries: {
			[draft.session.id]: {
				date: draft.session.date,
				title: draft.session.title,
				kind: 'strength',
				status: 'done',
				miles: 0,
				gain: 0,
				minutes: 30,
				rpe: 6,
				notes: '',
				guided: summary
			}
		},
		guidedDraft: pauseGuideTimer(createGuide(session('B'), 1000), 2000)
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
	assert.throws(
		() => parseBackup(JSON.stringify({ ...data, guidedDraft: { ...draft, step: 999 } })),
		/valid/
	);
	assert.throws(
		() => parseBackup(JSON.stringify({ ...data, guidedDraft: { ...draft, records: [] } })),
		/valid/
	);
});

void test('all strength movements have original animated GIFs and reduced-motion posters', () => {
	for (const name of new Set(
		strengthWorkouts.flatMap((workout) => workout.exercises.map((exercise) => exercise.name))
	)) {
		const slug = exerciseSlug(name);
		const gif = readFileSync(new URL(`../../static/exercises/${slug}.gif`, import.meta.url));
		assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
		assert.ok(gif.includes(Buffer.from('NETSCAPE2.0')));
		assert.equal(gif.readUInt16LE(6), 320);
		assert.equal(gif.readUInt16LE(8), 240);
		const png = readFileSync(new URL(`../../static/exercises/${slug}.png`, import.meta.url));
		assert.equal(png.subarray(1, 4).toString(), 'PNG');
	}
});
