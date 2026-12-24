import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitFixture } from '../../../tests/fixtures/fit.ts';
import {
	decodeFitActivity,
	fitDuplicate,
	fitMatches,
	saveFitActivity,
	FIT_SIZE_LIMIT
} from './fit-import.ts';
import { buildPlan, defaultProfile, parseBackup, type TrainingData } from './training.ts';
import { fitHeartRate, fitTreadmillGrade } from './fit-metrics.ts';
import { sessionLoadDetails, sessionTrainingLoad } from './training-load.ts';
const baseline: TrainingData = {
	version: 1,
	profile: defaultProfile('2026-12-07'),
	entries: {},
	heartRateSettings: { restingHeartRate: 50, maxHeartRate: 190 }
};

void test('decodes COROS-shaped treadmill summaries in native FIT units without inventing ascent or HR', async () => {
	const activity = await decodeFitActivity(fitFixture(), 'run.fit');
	assert.equal(activity.entry.date, '2026-12-10');
	assert.equal(activity.entry.miles, 3.423);
	assert.equal(activity.entry.minutes, 30);
	assert.equal(activity.entry.averageHeartRate, 130);
	assert.equal(activity.entry.surface, 'treadmill');
	assert.equal(activity.entry.gain, 0);
	assert.equal(activity.timerSeconds, 1800.09);
	assert.equal(activity.entry.treadmillIncline, undefined);
	assert.ok(activity.warnings.some((warning) => warning.includes('incline')));
	const missing = await decodeFitActivity(
		fitFixture({ avgHeartRate: undefined, totalAscent: undefined }),
		'missing.fit'
	);
	assert.equal(missing.entry.averageHeartRate, undefined);
	assert.equal(sessionTrainingLoad(missing.entry, baseline.heartRateSettings), null);
	assert.ok(missing.warnings.some((warning) => warning.includes('Ascent was not')));
});

void test('treadmill FIT grades fill only zero or missing ascent and survive a backup', async () => {
	for (const totalAscent of [0, undefined]) {
		const activity = await decodeFitActivity(
			fitFixture({ avgGrade: 5.25, totalAscent }),
			'hill.fit'
		);
		assert.equal(activity.entry.gain, 948);
		assert.equal(activity.entry.treadmillIncline, 5.25);
		assert.equal(activity.entry.isGainEstimated, true);
		assert.deepEqual(activity.warnings, []);
		const saved = saveFitActivity(baseline, activity, activity.entry, null);
		const [entry] = Object.values(parseBackup(JSON.stringify(saved)).entries);
		assert.equal(entry.gain, 948);
		assert.equal(entry.isGainEstimated, true);
	}
	const measured = await decodeFitActivity(
		fitFixture({ totalAscent: 100, avgGrade: 5 }),
		'measured.fit'
	);
	assert.equal(measured.entry.gain, 328);
	assert.equal(measured.entry.isGainEstimated, false);
	const trail = await decodeFitActivity(
		fitFixture({ subSport: 'trail', avgGrade: 5 }),
		'trail.fit'
	);
	assert.equal(trail.entry.gain, 0);
	assert.equal(trail.entry.treadmillIncline, undefined);
});

void test('changing grades use distance, ignore downhill and stationary samples, and round once', () => {
	const recordMesgs = [
		{ distance: 0, grade: 0 },
		{ distance: 500, grade: 10 },
		{ distance: 500, grade: 25 },
		{ distance: 1200, grade: -4 },
		{ distance: 2000, grade: 5 }
	];
	const lapMesgs = [
		{ totalDistance: 500, avgGrade: 8 },
		{ totalDistance: 1500, avgGrade: 0 }
	];
	const sessionMesgs = [{ avgGrade: 1 }];
	assert.deepEqual(fitTreadmillGrade({ recordMesgs, lapMesgs, sessionMesgs }, 2000), {
		incline: 4.5,
		gain: 294
	});
	assert.deepEqual(
		fitTreadmillGrade({ recordMesgs: recordMesgs.slice(0, 2), lapMesgs, sessionMesgs }, 2000),
		{ incline: 2, gain: 131 }
	);
	assert.deepEqual(
		fitTreadmillGrade(
			{ recordMesgs: Array.from({ length: 1000 }, (_, i) => ({ distance: i + 1, grade: 5 })) },
			1000
		),
		{ incline: 5, gain: 164 }
	);
	assert.equal(fitTreadmillGrade({ sessionMesgs: [{ avgGrade: 45 }] }, 2000), undefined);
	assert.equal(fitTreadmillGrade({ sessionMesgs: [{ avgPosGrade: 8 }] }, 2000), undefined);
});

void test('recording-local date handles midnight and timer time excludes pauses', async () => {
	const result = await decodeFitActivity(
		fitFixture({
			startTime: new Date('2026-12-11T02:15:00Z'),
			totalTimerTime: 600,
			totalElapsedTime: 1200
		}),
		'midnight.fit'
	);
	assert.equal(result.entry.date, '2026-12-10');
	assert.equal(result.entry.minutes, 10);
	assert.equal(result.elapsedSeconds, 1200);
});

void test('rejects corrupt files, non-activities, multisport files and oversized data', async () => {
	const corrupt = fitFixture();
	corrupt[corrupt.length - 1] ^= 1;
	await assert.rejects(decodeFitActivity(corrupt, 'broken.fit'), /checksum/);
	await assert.rejects(decodeFitActivity(new Uint8Array([1, 2]), 'bad.fit'), /FIT/);
	await assert.rejects(
		decodeFitActivity(fitFixture({}, 'workout'), 'plan.fit'),
		/not a recorded activity/
	);
	await assert.rejects(
		decodeFitActivity(fitFixture({}, 'activity', true), 'multi.fit'),
		/Multisport/
	);
	await assert.rejects(decodeFitActivity(new Uint8Array(FIT_SIZE_LIMIT + 1), 'big.fit'), /10 MB/);
});

void test('matches the plan, protects existing logs and deduplicates re-exports after backup restore', async () => {
	const activity = await decodeFitActivity(fitFixture(), 'run.fit');
	const target = fitMatches(
		activity.entry,
		buildPlan(baseline.profile).flatMap((week) => week.sessions)
	)[0];
	assert.ok(target);
	const saved = saveFitActivity(baseline, activity, activity.entry, target);
	assert.equal(Object.keys(saved.entries).length, 1);
	assert.equal(saved.entries[target.id].miles, 3.423);
	assert.deepEqual(saved.entries[target.id].heartRateReference, baseline.heartRateSettings);
	assert.equal(sessionTrainingLoad(saved.entries[target.id], baseline.heartRateSettings), 32.9);
	const restored = parseBackup(JSON.stringify(saved));
	assert.equal(fitDuplicate(restored.entries, activity.source), target.id);
	assert.throws(
		() => saveFitActivity(restored, activity, activity.entry, null),
		/already imported/
	);
	const exported = await decodeFitActivity(fitFixture({ totalCalories: 300 }), 'renamed.fit');
	assert.notEqual(exported.source.checksum, activity.source.checksum);
	assert.equal(fitDuplicate(restored.entries, exported.source), target.id);
	const previous = {
		...baseline,
		entries: {
			[target.id]: { ...activity.entry, importedActivity: undefined, notes: 'Keep my notes' }
		}
	};
	assert.throws(
		() => saveFitActivity(previous, activity, activity.entry, target),
		/Confirm replacing/
	);
	assert.equal(
		saveFitActivity(previous, activity, activity.entry, target, true).entries[target.id].notes,
		'Keep my notes'
	);
	assert.throws(
		() => saveFitActivity(baseline, activity, { ...activity.entry, date: '2026-12-09' }, target),
		/compatible/
	);
	const invalid = {
		...saved,
		entries: {
			[target.id]: {
				...saved.entries[target.id],
				importedActivity: { ...activity.source, checksum: 'bad' }
			}
		}
	};
	assert.throws(() => parseBackup(JSON.stringify(invalid)), /invalid/);
});

void test('strength imports keep guided records when updating and other sports do not count as running', async () => {
	const activity = await decodeFitActivity(
		fitFixture({ sport: 'training', subSport: 'strengthTraining' }),
		'strength.fit'
	);
	assert.equal(activity.entry.kind, 'strength');
	assert.equal(activity.entry.miles, 0);
	const target = fitMatches(
		activity.entry,
		buildPlan(baseline.profile).flatMap((week) => week.sessions)
	)[0];
	const guided = {
		workout: 'B' as const,
		startedAt: '2026-12-10T15:58:40Z',
		finishedAt: '2026-12-10T16:28:40Z',
		records: []
	};
	const previous = {
		...baseline,
		entries: { [target.id]: { ...activity.entry, importedActivity: undefined, guided } }
	};
	assert.deepEqual(
		saveFitActivity(previous, activity, activity.entry, target, true).entries[target.id].guided,
		guided
	);
	const ride = await decodeFitActivity(
		fitFixture({ sport: 'cycling', subSport: 'generic' }),
		'ride.fit'
	);
	assert.equal(ride.entry.kind, 'other');
	assert.equal(ride.entry.miles, 0);
});

void test('FIT sample load uses active time, weights hard intervals, and respects explicit HR edits', async () => {
	const start = new Date('2026-12-10T15:58:40Z');
	const time = (seconds: number) => new Date(start.getTime() + seconds * 1000);
	const recordMesgs = Array.from({ length: 31 }, (_, index) => ({
		timestamp: time(index * 10),
		heartRate: index < 10 ? 120 : index < 20 ? 190 : 160
	}));
	const eventMesgs = [
		{ timestamp: start, event: 'timer' as const, eventType: 'start' as const },
		{ timestamp: time(100), event: 'timer' as const, eventType: 'stopAll' as const },
		{ timestamp: time(200), event: 'timer' as const, eventType: 'start' as const },
		{ timestamp: time(300), event: 'timer' as const, eventType: 'stopAll' as const }
	];
	const heartRate = fitHeartRate({ recordMesgs, eventMesgs }, start, 200, 300);
	assert.deepEqual(heartRate?.bins, [
		[120, 100],
		[160, 100]
	]);
	assert.equal(fitHeartRate({ recordMesgs }, start, 200, 300), undefined);
	assert.equal(
		fitHeartRate({ recordMesgs: recordMesgs.slice(0, 3), eventMesgs }, start, 200, 300),
		undefined
	);
	const fit = await decodeFitActivity(fitFixture(), 'run.fit');
	const entry = {
		...fit.entry,
		minutes: 3.33,
		averageHeartRate: 140,
		importedActivity: {
			...fit.source,
			minutes: 3.33,
			averageHeartRate: 140,
			heartRate
		}
	};
	const saved = saveFitActivity(baseline, { ...fit, source: entry.importedActivity }, entry, null);
	const [restored] = Object.values(saved.entries);
	const measured = sessionLoadDetails(restored, baseline.heartRateSettings);
	const edited = sessionLoadDetails(
		{ ...restored, averageHeartRate: 139 },
		baseline.heartRateSettings
	);
	assert.equal(measured?.method, 'FIT heart-rate samples');
	assert.equal(edited?.method, 'average-HR estimate');
	assert.ok(measured && edited && measured.load > edited.load);
});
