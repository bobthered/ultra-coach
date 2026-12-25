import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { plannedSessionLoad, withPlanLoad } from './plan-load.ts';
import { planTemplate, emomSeconds, routineSession, isRoutine, type Routine } from './routines.ts';
import { advanceEmom } from './guided.ts';
import { strengthWorkouts } from './strength.ts';
import {
	adjustWeight,
	convertWeights,
	rememberedSettings,
	workoutSettings,
	configuredStrengthSession
} from './strength-settings.ts';
import { buildPlan, defaultProfile, parseBackup, type Session } from './training.ts';
import {
	completeGuideSet,
	changeGuideTarget,
	createGuide,
	beginGuide,
	guideElapsed,
	pauseGuideWorkout,
	resumeGuideWorkout,
	refreshGuideRounds,
	recordGuidedWorkout,
	elapsedClock,
	exerciseFormat,
	exerciseSlug,
	guideRemaining,
	guideSteps,
	isGuidedDraft,
	nextGuideSet,
	pauseGuideTimer,
	startGuideTimer,
	summarizeGuide,
	guideNotes,
	type GuidedDraft
} from './guided.ts';

const startedGuide = (...args: Parameters<typeof createGuide>) =>
	beginGuide(createGuide(...args), args[1] ?? Date.now());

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

void test('configured rounds override every scheduled view without mutating the original plan', () => {
	const planned = {
		...session(),
		sets: 2,
		detail: '2 sets per exercise, 30–40 min. Leave 2–3 reps in reserve.'
	};
	const settings = { A: { ...workoutSettings(undefined, 'A'), rounds: 4 } };
	const configured = configuredStrengthSession(planned, settings);
	assert.equal(configured.sets, 4);
	assert.match(configured.detail, /^4 circuit rounds,/);
	assert.equal(planned.sets, 2);
	assert.match(planned.detail, /^2 sets per exercise/);
	assert.equal(configuredStrengthSession(planned, {}).sets, 2);
	assert.equal(configuredStrengthSession({ ...planned, workout: 'B' }, settings).sets, 2);
	assert.equal(configuredStrengthSession({ ...planned, kind: 'run' }, settings).sets, 2);
	assert.equal(createGuide(planned, 1000, settings).session.sets, configured.sets);
	assert.equal(guideSteps(configured).length, 32);
});

void test('newer round settings refresh preparation without changing started guides or other inputs', () => {
	const planned = { ...session(), sets: 2 };
	const setup = { ...createGuide(planned, 1000), restSeconds: 19, weights: { 'Goblet squat': 25 } };
	const settings = {
		A: { ...workoutSettings(undefined, 'A'), rounds: 4, updatedAt: new Date(2000).toISOString() }
	};
	const refreshed = refreshGuideRounds(setup, planned, settings);
	assert.equal(refreshed.session.sets, 4);
	assert.equal(refreshed.roundsOverride, 4);
	assert.equal(refreshed.restSeconds, 19);
	assert.equal(refreshed.weights?.['Goblet squat'], 25);
	const manual = { ...refreshed, session: { ...refreshed.session, sets: 3 }, roundsOverride: 3 };
	assert.equal(refreshGuideRounds(manual, planned, settings), manual);
	const started = beginGuide(setup, 1500);
	assert.equal(refreshGuideRounds(started, planned, settings), started);
	assert.equal(started.session.sets, 2);
	const cleared = refreshGuideRounds(refreshed, planned, {
		A: { ...workoutSettings(undefined, 'A'), updatedAt: new Date(3000).toISOString() }
	});
	assert.equal(cleared.session.sets, 2);
	assert.equal(cleared.roundsOverride, undefined);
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
			assert.ok(isGuidedDraft(startedGuide(strength)));
		}
	}
});

void test('custom reps and farmer carry timers persist across rounds, backups and the next guide', () => {
	const settings = {
		F: {
			...workoutSettings(undefined, 'F'),
			restSetSeconds: 0,
			restExerciseSeconds: 0,
			rounds: 2,
			targets: { 'Easy glute bridge': 12, 'Light farmer carry': 45 }
		}
	};
	let draft = startedGuide(session('F'), 1000, settings);
	draft = completeGuideSet(draft, 2000);
	assert.equal(draft.records[0].actual, 12);
	draft = completeGuideSet(changeGuideTarget(draft, 'Dead bug', 7), 3000);
	draft = completeGuideSet(draft, 4000);
	assert.deepEqual(
		draft.records.slice(1).map((record) => record.actual),
		[7, 7]
	);
	assert.equal(draft.remainingMs, 45000);
	draft = changeGuideTarget(startGuideTimer(draft, 5000), 'Light farmer carry', 60, 15000);
	assert.equal(guideRemaining(draft, 17000), 48000);
	draft = changeGuideTarget(pauseGuideTimer(draft, 17000), 'Light farmer carry', 40, 19000);
	assert.equal(guideRemaining(draft, 20000), 28000);
	draft = completeGuideSet(draft, 21000);
	draft = changeGuideTarget(draft, 'Easy glute bridge', 9);
	const backup = parseBackup(
		JSON.stringify({
			version: 1,
			profile: defaultProfile('2026-12-07'),
			entries: {},
			guidedDraft: draft
		})
	);
	draft = backup.guidedDraft!;
	while (draft.phase === 'work') draft = completeGuideSet(draft, 25000);
	assert.deepEqual(
		draft.records.map((record) => record.actual),
		[12, 7, 7, 40, 9, 7, 7, 40]
	);
	const saved = parseBackup(JSON.stringify(recordGuidedWorkout(backup, draft)));
	assert.match(saved.entries[draft.session.id].notes, /Light farmer carry · set 2 · 40 sec/);
	const next = createGuide(session('F'), 30000, saved.strengthSettings);
	assert.deepEqual(next.targets, {
		'Easy glute bridge': 9,
		'Dead bug': 7,
		'Light farmer carry': 40
	});
	assert.equal(guideSteps(next.session, next.format, next.targets)[0].dose, '9 reps');
});

void test('invalid targets cannot enter drafts or backups and skipped changes do not become defaults', () => {
	let draft = startedGuide(session(), 1000);
	for (const targets of [
		{ 'Goblet squat': 0 },
		{ 'Goblet squat': 2.5 },
		{ 'Suitcase carry': 601 },
		{ 'Light farmer carry': 30 }
	]) {
		assert.equal(isGuidedDraft({ ...draft, targets }), false);
		assert.throws(
			() =>
				parseBackup(
					JSON.stringify({
						version: 1,
						profile: defaultProfile('2026-12-07'),
						entries: {},
						strengthSettings: { A: { ...workoutSettings(undefined, 'A'), targets } }
					})
				),
			/valid/
		);
	}
	draft = completeGuideSet(changeGuideTarget(draft, 'Goblet squat', 13), 2000, true);
	draft = completeGuideSet(nextGuideSet(draft), 3000);
	const saved = recordGuidedWorkout(
		{ version: 1, profile: defaultProfile('2026-12-07'), entries: {} },
		{ ...draft, phase: 'review' }
	);
	assert.equal(saved.strengthSettings?.A?.targets?.['Goblet squat'], undefined);
});

void test('Complete confirms the target without rep tapping; skipped work stays explicit', () => {
	let draft = startedGuide(session(), 1000);
	draft = completeGuideSet(draft, 2000);
	assert.equal(draft.records[0].actual, 6);
	assert.equal(draft.phase, 'rest');
	assert.equal(guideRemaining(draft, 3000), 119_000);
	draft = completeGuideSet({ ...nextGuideSet(draft), reps: 6 }, 4000);
	assert.equal(draft.records[1].side, 'left');
	assert.equal(draft.remainingMs, 10_000);
	draft = completeGuideSet(nextGuideSet(draft), 5000, true);
	assert.equal(draft.records[2].side, 'right');
	assert.equal(draft.records[2].isSkipped, true);
	assert.equal(draft.records[2].actual, 0);
	assert.equal(draft.remainingMs, 120_000);
});

void test('timers use deadlines across backgrounding, pause correctly, and require confirmation', () => {
	let draft: GuidedDraft = {
		...startedGuide(session(), 1000),
		restSeconds: 0,
		exerciseRestSeconds: 0
	};
	while (guideSteps(draft.session)[draft.step].mode !== 'time')
		draft = completeGuideSet(draft, 1000, true);
	const startingStep = draft.step;
	assert.equal(completeGuideSet(draft, 100000).records.at(-1)?.actual, 30);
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
	let draft: GuidedDraft = {
		...startedGuide(session(), 1000),
		restSeconds: 0,
		exerciseRestSeconds: 0
	};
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

				notes: '',
				guided: summary
			}
		},
		guidedDraft: pauseGuideTimer(startedGuide(session('B'), 1000), 2000)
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
		const gif = readFileSync(new URL(`../../../static/exercises/${slug}.gif`, import.meta.url));
		assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
		assert.ok(gif.includes(Buffer.from('NETSCAPE2.0')));
		assert.equal(gif.readUInt16LE(6), 320);
		assert.equal(gif.readUInt16LE(8), 240);
		const png = readFileSync(new URL(`../../../static/exercises/${slug}.png`, import.meta.url));
		assert.equal(png.subarray(1, 4).toString(), 'PNG');
	}
});

void test('saved routine settings distinguish set and exercise rest and record the load used', () => {
	const configured = {
		...workoutSettings(undefined, 'A'),
		weightUnit: 'kg' as const,
		restSetSeconds: 17,
		restExerciseSeconds: 43,
		weights: { 'Goblet squat': 16 }
	};
	let draft = startedGuide({ ...session(), sets: 2 }, 1000, { A: configured });
	configured.weights['Goblet squat'] = 24;
	assert.equal(draft.weights?.['Goblet squat'], 16);
	draft = completeGuideSet({ ...draft, reps: 6 }, 2000);
	assert.equal(draft.remainingMs, 43_000);
	assert.equal(draft.records[0].weight, 16);
	assert.equal(draft.records[0].weightUnit, 'kg');
	while (draft.step < 8) draft = completeGuideSet(nextGuideSet(draft), 3000);
	assert.equal(draft.remainingMs, 17_000);
	draft = completeGuideSet({ ...nextGuideSet(draft), weights: { 'Goblet squat': 20 } }, 4000);
	assert.equal(draft.records[8].weight, 20);
	assert.match(guideNotes(summarizeGuide(draft, 4000)), /16 kg \/ bell/);
	const converted = convertWeights(configured, 'lb');
	assert.equal(converted.weights['Goblet squat'], 52.91);
	assert.equal(convertWeights(converted, 'kg').weights['Goblet squat'], 24);
});

void test('circuits visit every exercise in each round; old drafts keep their original order', () => {
	const planned = { ...session(), sets: 3 };
	const steps = guideSteps(planned);
	assert.deepEqual(
		steps.map((step) => step.set),
		Array.from({ length: 24 }, (_, index) => Math.floor(index / 8) + 1)
	);
	assert.equal(steps[1].exercise, 'Kettlebell step-up');
	assert.equal(steps[8].exercise, 'Goblet squat');
	const legacy = { ...startedGuide(planned, 1000), format: undefined };
	const resumed = nextGuideSet(completeGuideSet(legacy, 2000));
	assert.equal(guideSteps(resumed.session, 'sets')[resumed.step].exercise, 'Goblet squat');
	assert.equal(guideSteps(resumed.session, 'sets')[resumed.step].set, 2);
	assert.ok(isGuidedDraft(resumed));
	const custom = startedGuide(planned, 1000, {
		A: { ...workoutSettings(undefined, 'A'), rounds: 2 }
	});
	assert.equal(custom.session.sets, 2);
	assert.equal(summarizeGuide(custom).rounds, 2);
	assert.equal(summarizeGuide(startedGuide(planned)).rounds, undefined);
});

void test('five-pound controls clamp at zero and work in kilograms', () => {
	assert.equal(adjustWeight(25, 'lb', 1), 30);
	assert.equal(adjustWeight(25, 'lb', -1), 20);
	assert.equal(adjustWeight(2, 'lb', -1), 0);
	assert.equal(adjustWeight(undefined, 'lb', 1), 5);
	assert.equal(adjustWeight(10, 'kg', 1), 12.27);
});

void test('latest completed loads and rests carry forward while newer settings edits take precedence', () => {
	let draft = startedGuide(session(), 1000);
	draft = completeGuideSet(
		{ ...draft, weights: { 'Goblet squat': 25 }, restSeconds: 20, exerciseRestSeconds: 40 },
		2000
	);
	const guided = summarizeGuide(draft, 3000);
	const entry = {
		date: session().date,
		title: 'Strength',
		kind: 'strength' as const,
		status: 'done' as const,
		miles: 0,
		gain: 0,
		minutes: 30,

		notes: '',
		guided
	};
	const entries = { [session().id]: entry };
	const remembered = rememberedSettings(undefined, entries);
	assert.equal(remembered.A?.weights['Goblet squat'], 25);
	assert.equal(remembered.A?.restSetSeconds, 20);
	assert.equal(remembered.A?.restExerciseSeconds, 40);
	const edited = {
		A: {
			...remembered.A,
			weights: { 'Goblet squat': 35 },
			updatedAt: new Date(4000).toISOString()
		}
	};
	assert.equal(rememberedSettings(edited, entries).A?.weights['Goblet squat'], 35);
	guided.records[0].isSkipped = true;
	assert.deepEqual(rememberedSettings(undefined, entries), {});
});

void test('settings and legacy drafts round-trip without losing old logs; invalid settings are rejected', () => {
	const draft = startedGuide(session(), 1000);
	delete draft.exerciseRestSeconds;
	delete draft.weights;
	delete draft.weightUnit;
	const data = {
		version: 1,
		profile: defaultProfile('2026-12-07'),
		entries: {},
		guidedDraft: draft,
		strengthSettings: { A: workoutSettings(undefined, 'A') }
	};
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
	for (const setting of [
		{ ...data.strengthSettings.A, restSetSeconds: -1 },
		{ ...data.strengthSettings.A, restExerciseSeconds: 601 },
		{ ...data.strengthSettings.A, weights: { 'Goblet squat': -5 } }
	])
		assert.throws(
			() => parseBackup(JSON.stringify({ ...data, strengthSettings: { A: setting } })),
			/valid/
		);
});

void test('preparation does not count toward workout time; closing pauses and resuming excludes the gap', () => {
	const prepared = createGuide(session(), 1000);
	assert.equal(prepared.phase, 'setup');
	assert.equal(guideElapsed(prepared, 301000), 0);
	let draft = beginGuide(prepared, 301000);
	assert.equal(draft.phase, 'work');
	assert.equal(draft.startedAt, new Date(301000).toISOString());
	assert.equal(guideElapsed(draft, 361000), 60000);
	draft = pauseGuideWorkout(draft, 361000);
	assert.equal(guideElapsed(draft, 999000), 60000);
	draft = resumeGuideWorkout(draft, 999000);
	assert.equal(guideElapsed(draft, 1029000), 90000);
	assert.equal(elapsedClock(3_661_000), '01:01:01');
	assert.deepEqual(
		parseBackup(
			JSON.stringify({
				version: 1,
				profile: defaultProfile('2026-12-07'),
				entries: {},
				guidedDraft: draft
			})
		).guidedDraft,
		draft
	);
});

void test('the last exercise freezes total time and records one workout with no duplicate on retry', () => {
	let draft: GuidedDraft = {
		...startedGuide(session(), 1000),
		restSeconds: 0,
		exerciseRestSeconds: 0,
		weights: { 'Goblet squat': 25 }
	};
	for (let index = 0; index < 8; index++) draft = completeGuideSet(draft, 186000);
	assert.equal(draft.phase, 'review');
	assert.equal(guideElapsed(draft, 900000), 185000);
	const data = recordGuidedWorkout(
		{ version: 1, profile: defaultProfile('2026-12-07'), entries: {} },
		draft
	);
	const entry = data.entries[session().id];
	assert.equal(entry.minutes, 4);
	assert.equal(entry.guided?.elapsedMs, 185000);
	assert.equal(entry.guided?.finishedAt, new Date(186000).toISOString());
	assert.equal('rpe' in entry, false);
	assert.match(entry.notes, /Total workout time: 00:03:05/);
	assert.equal(data.strengthSettings?.A?.weights['Goblet squat'], 25);
	assert.deepEqual(recordGuidedWorkout(data, draft), data);
	assert.deepEqual(parseBackup(JSON.stringify(data)), data);
});

void test('unfinished and entirely skipped guides never count as completed workouts', () => {
	const data = { version: 1 as const, profile: defaultProfile('2026-12-07'), entries: {} };
	assert.deepEqual(recordGuidedWorkout(data, createGuide(session(), 1000)).entries, {});
	let draft: GuidedDraft = {
		...startedGuide(session(), 1000),
		restSeconds: 0,
		exerciseRestSeconds: 0
	};
	for (let index = 0; index < 8; index++) draft = completeGuideSet(draft, 2000, true);
	assert.deepEqual(recordGuidedWorkout(data, draft).entries, {});
	const legacy = { ...draft };
	delete legacy.elapsedMs;
	delete legacy.resumedAt;
	delete legacy.finishedAt;
	assert.equal(guideElapsed(legacy, 900000), 1000);
});

void test('unscheduled strength drafts survive backup restore without accepting malformed activity IDs', () => {
	const extraSession = { ...session(), id: '2026-12-09-activity-123', date: '2026-12-09' };
	const draft = createGuide(extraSession, 1000);
	const data = {
		version: 1,
		profile: defaultProfile('2026-12-09'),
		entries: {},
		guidedDraft: draft
	};
	assert.ok(isGuidedDraft(draft));
	assert.deepEqual(parseBackup(JSON.stringify(data)).guidedDraft, draft);
	for (const id of ['2026-12-09-activity-invalid', '2026-12-08-activity-123', '2026-12-09-other']) {
		assert.equal(isGuidedDraft({ ...draft, session: { ...extraSession, id } }), false);
	}
});

const bells: Routine = {
	id: 'routine-test',
	name: 'Bells',
	format: 'emom',
	rounds: 2,
	restSeconds: 45,
	exerciseRestSeconds: 15,
	weightUnit: 'lb',
	movements: [
		{ name: 'Swing', target: 10, mode: 'reps', weight: 35, isPerSide: false },
		{ name: 'Carry', target: 20, mode: 'time', isPerSide: false }
	]
};
void test('EMOM preserves minute boundaries, pauses and records only confirmed reps', () => {
	const s = routineSession(bells, '2026-12-08');
	const initial = startedGuide(s, 0);
	const rest = completeGuideSet(initial, 18000);
	assert.equal(guideRemaining(rest, 18000), 42000);
	const paused = pauseGuideWorkout(rest, 20000);
	assert.equal(advanceEmom(paused, 90000), paused);
	const resumed = resumeGuideWorkout(paused, 90000);
	const second = advanceEmom(resumed, 130100);
	assert.equal(second.step, 1);
	assert.equal(second.deadline, 190000);
	assert.equal(advanceEmom(second, 150000).phase, 'rest');
	const review = advanceEmom(second, 400000);
	assert.equal(review.phase, 'review');
	assert.equal(review.elapsedMs, 240000);
	assert.deepEqual(
		review.records.map((r) => r.actual),
		[10, 20, 0, 20]
	);
	assert.equal(review.records[0].weight, 35);
	assert.ok(review.records[2].isSkipped);
	const data = recordGuidedWorkout(
		{
			version: 1,
			profile: defaultProfile(s.date),
			entries: {},
			routines: [bells],
			addedWorkouts: { [s.id]: s }
		},
		review
	);
	assert.equal(parseBackup(JSON.stringify(data)).entries[s.id].minutes, 4);
	assert.ok(isGuidedDraft(rest));
	assert.ok(isGuidedDraft(paused));
	assert.equal(isRoutine({ ...bells, movements: [{ ...bells.movements[1], target: 61 }] }), false);
});
void test('custom circuits support repeated movements, independent weights, sides and rest', () => {
	const routine: Routine = {
		...bells,
		format: 'circuit',
		movements: [
			bells.movements[0],
			{ ...bells.movements[0], weight: 20, target: 5, isPerSide: true }
		]
	};
	const s = routineSession(routine, '2026-12-08');
	assert.deepEqual(
		guideSteps(s).map((step) => step.target),
		[10, 5, 5, 10, 5, 5]
	);
	const first = completeGuideSet(startedGuide(s, 0), 1000);
	assert.equal(first.remainingMs, 15000);
	const second = completeGuideSet(nextGuideSet(first), 20000);
	assert.equal(second.records[1].weight, 20);
	assert.equal(completeGuideSet(nextGuideSet(second), 40000).remainingMs, 45000);
});

const grouped: Routine = {
	...bells,
	format: 'circuit',
	rounds: 1,
	exerciseRestSeconds: 0,
	movements: [
		{
			repeats: 2,
			restSeconds: 41,
			afterSeconds: 13,
			items: [
				{ repeats: 2, restSeconds: 9, afterSeconds: 7, items: [bells.movements[0]] },
				bells.movements[1]
			]
		},
		bells.movements[0]
	]
};
void test('nested repeats use the innermost applicable rest and preserve per-movement weights', () => {
	const s = routineSession(grouped, '2026-12-08');
	const steps = guideSteps(s);
	assert.deepEqual(
		steps.map((step) => step.exercise),
		['Swing', 'Swing', 'Carry', 'Swing', 'Swing', 'Carry', 'Swing']
	);
	assert.deepEqual(
		steps.map((step) => step.groupRest),
		[9, 7, 41, 9, 7, 13, undefined]
	);
	assert.equal(new Set(steps.map((step) => step.key)).size, 7);
	let draft = startedGuide(s, 0);
	for (const [index, step] of steps.entries()) {
		draft = completeGuideSet(draft, 1000 + index * 60000);
		assert.ok(isGuidedDraft(draft));
		assert.equal(draft.remainingMs, (step.groupRest ?? 0) * 1000);
		if (draft.phase === 'rest') draft = nextGuideSet(draft);
	}
	assert.equal(draft.phase, 'review');
	assert.equal(draft.records[4].weight, 35);
	assert.equal(plannedSessionLoad(s, defaultProfile(s.date)).plannedMinutes, 5.4);
	assert.ok(!isRoutine({ ...grouped, rounds: 60 }));
	assert.ok(!isRoutine({ ...grouped, movements: [{ ...grouped.movements[0], items: [] }] }));
});
void test('EMOM adds group breaks once, after the minute, even on delayed updates', () => {
	const routine: Routine = { ...grouped, format: 'emom' };
	const draft = startedGuide(routineSession(routine, '2026-12-08'), 0);
	assert.equal(emomSeconds(routine), 506);
	const rest = completeGuideSet(draft, 10000);
	assert.equal(rest.remainingMs, 59000);
	assert.equal(advanceEmom(rest, 68000).phase, 'rest');
	assert.equal(advanceEmom(rest, 69000).phase, 'work');
	const review = advanceEmom(rest, 600000);
	assert.equal(review.phase, 'review');
	assert.equal(review.elapsedMs, 506000);
});
void test('plan edits preserve scheduled IDs and backups while restoring defaults independently', () => {
	const profile = defaultProfile('2026-12-07');
	const plan = buildPlan(profile);
	const a = plan.flatMap((w) => w.sessions).find((s) => s.workout === 'A')!;
	const template = planTemplate(
		strengthWorkouts[0],
		{ A: { ...workoutSettings(undefined, 'A'), targets: { 'Goblet squat': 18 } } },
		2
	);
	assert.equal(guideSteps(routineSession(template, a.date))[0].target, 18);
	const routine = { ...grouped, id: template.id };
	const edited = withPlanLoad(plan, profile, undefined, {}, [routine])
		.flatMap((w) => w.sessions)
		.find((s) => s.id === a.id)!;
	assert.equal(edited.title, grouped.name);
	const draft = startedGuide(edited, 0);
	const data = parseBackup(
		JSON.stringify({ version: 1, profile, routines: [routine], entries: {}, guidedDraft: draft })
	);
	assert.deepEqual(data.routines, [routine]);
	assert.equal(data.guidedDraft?.session.id, a.id);
	assert.equal(a.workout, 'A');
});

void test('a whole-round EMOM records all five exercises together and ends at 20 minutes', () => {
	const routine: Routine = {
		...bells,
		rounds: 20,
		emomMode: 'round',
		movements: ['Row', 'Overhead Press', 'Goblet squat', 'Swing', 'Push-up'].map((name, i) => ({
			name,
			target: 4,
			mode: 'reps',
			isPerSide: false,
			weight: i < 4 ? 35 : undefined
		}))
	};
	const session = routineSession(routine, '2026-12-08');
	assert.equal(session.plannedMinutes, 20);
	assert.equal(plannedSessionLoad(session, defaultProfile(session.date)).plannedMinutes, 20);
	assert.equal(emomSeconds({ ...routine, emomMode: undefined }), 6000);
	let draft = startedGuide(session, 0);
	for (let minute = 0; minute < 20; minute++) {
		draft = completeGuideSet(draft, minute * 60000 + 22000);
		assert.equal(draft.remainingMs, 38000);
		assert.equal(draft.records.length, (minute + 1) * 5);
		assert.ok(isGuidedDraft(draft));
		draft = advanceEmom(draft, (minute + 1) * 60000);
	}
	assert.equal(draft.phase, 'review');
	assert.equal(draft.elapsedMs, 1200000);
	assert.equal(
		draft.records.reduce((sum, s) => sum + s.actual, 0),
		400
	);
	assert.equal(draft.records[99].weight, undefined);
	const data = recordGuidedWorkout(
		{ version: 1, profile: defaultProfile(session.date), entries: {} },
		draft
	);
	assert.equal(parseBackup(JSON.stringify(data)).entries[session.id].minutes, 20);
});
void test('whole-round EMOM skips expired rounds together, including timed items and nested sets', () => {
	const routine: Routine = { ...grouped, rounds: 3, format: 'emom', emomMode: 'round' };
	const draft = startedGuide(routineSession(routine, '2026-12-08'), 0);
	assert.equal(emomSeconds(routine), 180);
	const skipped = advanceEmom(draft, 125000);
	assert.equal(skipped.step, 14);
	assert.ok(skipped.records.every((r) => r.isSkipped && r.actual === 0));
	const paused = pauseGuideWorkout(skipped, 130000);
	const resumed = resumeGuideWorkout(paused, 140000);
	const rest = completeGuideSet(resumed, 150000);
	assert.equal(rest.remainingMs, 40000);
	assert.equal(advanceEmom(rest, 190000).elapsedMs, 180000);
});
