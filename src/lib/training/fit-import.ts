import {
	fitHeartRate,
	fitTreadmillGrade,
	fitNumber as numeric,
	fitTime as timestamp,
	lapTotal,
	recordedDistance
} from './fit-metrics.ts';
import type { FitMessages } from '@garmin/fitsdk';
import { dateKey, parseBackup, type Entry, type Session, type TrainingData } from './training.ts';
import type { FitSource } from './fit-source.ts';

export const FIT_SIZE_LIMIT = 10 * 1024 * 1024;
export type FitActivity = {
	entry: Entry;
	messages: FitMessages;
	bytes: Uint8Array;
	source: FitSource;
	warnings: string[];
	device: string;
	sport: string;
	elapsedSeconds: number;
	timerSeconds: number;
	laps: number;
	records: number;
};
const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
export const decodeFitActivity = async (
	bytes: Uint8Array,
	fileName: string
): Promise<FitActivity> => {
	if (bytes.byteLength < 14 || bytes.byteLength > FIT_SIZE_LIMIT)
		throw new Error('Choose a FIT activity file no larger than 10 MB.');
	const { Decoder, Stream } = await import('@garmin/fitsdk');
	const decoder = new Decoder(Stream.fromByteArray(bytes));
	if (!decoder.isFIT() || !decoder.checkIntegrity())
		throw new Error('This file is not a valid, complete FIT file (header or checksum failed).');
	const { messages, errors } = decoder.read({ includeUnknownData: true });
	if (errors.length)
		throw new Error('The FIT file could not be decoded completely. Export it again from COROS.');
	if (messages.fileIdMesgs?.[0]?.type !== 'activity')
		throw new Error(
			'This is not a recorded activity. Export the completed activity, not a workout plan or course.'
		);
	if (messages.sessionMesgs?.length !== 1)
		throw new Error(
			'Import one activity session at a time. Multisport files are not supported yet.'
		);
	const session = messages.sessionMesgs[0];
	const warnings: string[] = [];
	const start = session.startTime;
	if (!timestamp(start)) throw new Error('The FIT activity has no valid start time.');
	const activity = messages.activityMesgs?.[0];
	const laps = messages.lapMesgs ?? [];
	const active = [
		session.totalTimerTime,
		activity?.totalTimerTime,
		lapTotal(laps.map((lap) => lap.totalTimerTime))
	].find((time) => numeric(time) && time > 0);
	const timer = active ?? session.totalElapsedTime;
	if (!numeric(timer) || timer <= 0)
		throw new Error('The FIT activity has no usable workout duration.');
	if (active === undefined)
		warnings.push('Active timer time was not exported. Recorded elapsed time is used.');
	const elapsed = numeric(session.totalElapsedTime) ? session.totalElapsedTime : timer;
	const heartRate =
		active === undefined ? undefined : fitHeartRate(messages, start, active, elapsed);
	const sport = String(session.sport ?? 'generic');
	const subSport = String(session.subSport ?? 'generic');
	const isStrength = subSport === 'strengthTraining';
	const isWalking = sport === 'walking' || sport === 'hiking';
	const isRunning = sport === 'running';
	const isDistance = isRunning || isWalking;
	const isTreadmill = subSport === 'indoorRunning' || subSport === 'treadmill';
	const kind: Entry['kind'] = isStrength ? 'strength' : isDistance ? 'run' : 'other';
	let date = dateKey(start);
	if (numeric(activity?.localTimestamp) && timestamp(activity?.timestamp)) {
		const offset = (activity.localTimestamp + 631065600) * 1000 - activity.timestamp.getTime();
		if (Math.abs(offset) <= 24 * 3600_000)
			date = new Date(start.getTime() + offset).toISOString().slice(0, 10);
		else warnings.push('The file has an unusual timezone offset. Confirm the activity date.');
	} else
		warnings.push(
			'No recording timezone was exported; the date uses this device timezone. Confirm it before importing.'
		);
	const meters = numeric(session.totalDistance)
		? session.totalDistance
		: (lapTotal(laps.map((lap) => lap.totalDistance)) ?? recordedDistance(messages));
	const lapAscent = lapTotal(laps.map((lap) => lap.totalAscent));
	const climbed =
		numeric(session.totalAscent) && !(isTreadmill && !session.totalAscent && lapAscent)
			? session.totalAscent
			: lapAscent;
	const treadmillGrade =
		isDistance && isTreadmill ? fitTreadmillGrade(messages, meters ?? 0) : undefined;
	const isGainEstimated = !climbed && treadmillGrade !== undefined && treadmillGrade.incline > 0;
	if (isDistance && meters !== undefined && !numeric(session.totalDistance))
		warnings.push(
			'Distance uses recorded lap or track totals because the FIT session did not include distance.'
		);
	if (isDistance && meters === undefined)
		warnings.push('Distance was not exported. Enter the actual distance before importing.');
	if (isDistance && climbed === undefined && !treadmillGrade)
		warnings.push('Ascent was not exported. Review climbing before importing.');
	if (isTreadmill && isDistance && !treadmillGrade && !climbed)
		warnings.push(
			'Treadmill incline was not exported in a usable form. Enter the average incline below to estimate climbing.'
		);
	const hr = session.avgHeartRate;
	const lapSeconds = lapTotal(laps.map((lap) => lap.totalTimerTime));
	const lapBeats = lapTotal(
		laps.map((lap) =>
			numeric(lap.avgHeartRate) &&
			lap.avgHeartRate >= 30 &&
			lap.avgHeartRate <= 250 &&
			numeric(lap.totalTimerTime)
				? lap.avgHeartRate * lap.totalTimerTime
				: undefined
		)
	);
	const lapAverage =
		lapSeconds &&
		lapBeats !== undefined &&
		Math.abs(lapSeconds - timer) <= Math.max(2, timer * 0.02)
			? Math.round(lapBeats / lapSeconds)
			: undefined;
	const averageHeartRate =
		numeric(hr) && Number.isInteger(hr) && hr >= 30 && hr <= 250
			? hr
			: (heartRate?.average ?? lapAverage);
	const minutes = Math.max(0.01, round(timer / 60, 2));
	if (averageHeartRate === undefined)
		warnings.push(
			'Average heart rate was not exported or is invalid; HR training load will be unavailable.'
		);
	if (isStrength)
		warnings.push(
			'Strength duration and HR are imported. Individual exercise names, reps, sets, and weights are not mapped to guided circuits.'
		);
	if (!isDistance && !isStrength)
		warnings.push(
			'This sport is recorded as Other: it contributes HR load, but does not count as running or strength.'
		);
	const checksumBytes = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
	const checksum = Array.from(new Uint8Array(checksumBytes), (byte) =>
		byte.toString(16).padStart(2, '0')
	).join('');
	const source: FitSource = {
		format: 'fit',
		...(heartRate ? { heartRate, minutes, averageHeartRate } : {}),
		checksum,
		activityId: `fit:${sport}:${subSport}:${start.toISOString()}`,
		startedAt: start.toISOString(),
		fileName: (fileName || 'clipboard.fit').slice(0, 255)
	};
	const title = isStrength
		? 'COROS strength workout'
		: isTreadmill
			? 'COROS treadmill run'
			: isRunning
				? 'COROS run'
				: isWalking
					? 'COROS walk / hike'
					: `FIT activity / ${sport}`;
	const entry: Entry = {
		date,
		title,
		kind,
		status: 'done',
		miles: isDistance && meters !== undefined ? round(meters / 1609.344, 3) : 0,
		gain: isGainEstimated
			? treadmillGrade.gain
			: isDistance && climbed !== undefined
				? Math.round(climbed * 3.280839895)
				: 0,
		...(treadmillGrade ? { treadmillIncline: treadmillGrade.incline, isGainEstimated } : {}),
		minutes,
		notes: '',
		...(averageHeartRate === undefined ? {} : { averageHeartRate }),
		...(isDistance
			? {
					activityMode: isWalking ? ('walk' as const) : ('run' as const),
					...(isTreadmill
						? { surface: 'treadmill' as const }
						: subSport === 'trail' || subSport === 'street'
							? { surface: 'outdoor' as const }
							: {})
				}
			: {}),
		importedActivity: source
	};
	return {
		entry,
		messages,
		bytes,
		source,
		warnings,
		sport: `${sport} / ${subSport}`,
		device: String(
			messages.fileIdMesgs[0].productName ?? messages.fileIdMesgs[0].manufacturer ?? 'FIT device'
		),
		elapsedSeconds: numeric(session.totalElapsedTime) ? session.totalElapsedTime : timer,
		timerSeconds: timer,
		laps: messages.lapMesgs?.length ?? 0,
		records: messages.recordMesgs?.length ?? 0
	};
};

export const fitDuplicate = (entries: Record<string, Entry>, source: FitSource) =>
	Object.entries(entries).find(
		([, entry]) =>
			entry.importedActivity?.checksum === source.checksum ||
			entry.importedActivity?.activityId === source.activityId
	)?.[0];

export const fitMatches = (entry: Entry, sessions: Session[]) =>
	sessions.filter(
		(session) =>
			session.date === entry.date &&
			(session.kind === entry.kind || (entry.kind === 'run' && session.kind === 'race'))
	);

export const saveFitActivity = (
	data: TrainingData,
	activity: FitActivity,
	draft: Entry,
	target: Session | null,
	isReplaceConfirmed = false
): TrainingData => {
	if (fitDuplicate(data.entries, activity.source))
		throw new Error(
			'This FIT activity is already imported. Edit or remove its existing journal entry instead.'
		);
	if (target && !fitMatches(draft, [target]).length)
		throw new Error('Choose a compatible planned workout on the activity date.');
	const previous = target ? data.entries[target.id] : undefined;
	if (previous && !isReplaceConfirmed)
		throw new Error('Confirm replacing the existing totals, or choose an additional activity.');
	if (draft.minutes <= 0 || draft.date > dateKey(new Date()))
		throw new Error('Use a completed activity date and a duration greater than zero.');
	const isDistance = draft.kind === 'run' || draft.kind === 'race';
	const entry: Entry = {
		...draft,
		status: 'done',
		kind: target?.kind ?? draft.kind,
		miles: isDistance ? draft.miles : 0,
		gain: isDistance ? draft.gain : 0,
		title: target?.title ?? draft.title,
		notes: [previous?.notes, draft.notes].filter(Boolean).join('\n\n'),
		...(previous?.guided && draft.kind === 'strength' ? { guided: previous.guided } : {}),
		...(draft.averageHeartRate !== undefined &&
		(previous?.heartRateReference ?? data.heartRateSettings)
			? { heartRateReference: { ...(previous?.heartRateReference ?? data.heartRateSettings)! } }
			: {}),
		importedActivity: activity.source
	};
	let stamp = new Date(activity.source.startedAt).getTime();
	while (
		data.entries[`${draft.date}-activity-${stamp}`] ||
		data.addedWorkouts?.[`${draft.date}-activity-${stamp}`]
	)
		stamp++;
	const id = target?.id ?? `${draft.date}-activity-${stamp}`;
	// Use the backup validator so imports and later restores accept the same data.
	return parseBackup(JSON.stringify({ ...data, entries: { ...data.entries, [id]: entry } }));
};
