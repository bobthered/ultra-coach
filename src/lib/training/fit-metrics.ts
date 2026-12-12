import type { FitMessages } from '@garmin/fitsdk';
import type { FitHeartRate } from './fit-source.ts';

export const fitNumber = (value: unknown): value is number =>
	typeof value === 'number' && Number.isFinite(value) && value >= 0;

export const fitTime = (value: unknown): value is Date =>
	value instanceof Date && Number.isFinite(value.getTime());

export const lapTotal = (values: unknown[]) =>
	values.length && values.every(fitNumber)
		? values.reduce((sum, value) => sum + value, 0)
		: undefined;

export const recordedDistance = (messages: FitMessages) => {
	let meters: number | undefined;
	for (const record of messages.recordMesgs ?? []) {
		if (fitNumber(record.distance)) meters = Math.max(meters ?? 0, record.distance);
	}
	return meters;
};

export const fitHeartRate = (
	messages: FitMessages,
	start: Date,
	activeSeconds: number,
	elapsedSeconds: number
): FitHeartRate | undefined => {
	const first = start.getTime();
	const last = first + elapsedSeconds * 1000;
	const windows: [number, number][] = [];
	const events = (messages.eventMesgs ?? [])
		.filter((event) => event.event === 'timer' && fitTime(event.timestamp))
		.sort((a, b) => Number(a.timestamp) - Number(b.timestamp));
	if (events.length) {
		let runningSince: number | undefined;
		for (const event of events) {
			const time = Math.min(last, Math.max(first, Number(event.timestamp)));
			if (event.eventType === 'start') runningSince ??= time;
			else if (
				['stop', 'stopAll', 'stopDisable', 'stopDisableAll'].includes(String(event.eventType))
			) {
				if (runningSince !== undefined && time > runningSince) windows.push([runningSince, time]);
				runningSince = undefined;
			}
		}
		if (runningSince !== undefined && last > runningSince) windows.push([runningSince, last]);
	} else if (Math.abs(elapsedSeconds - activeSeconds) <= 2) {
		windows.push([first, last]);
	}
	const seconds = windows.reduce((sum, [from, to]) => sum + (to - from) / 1000, 0);
	if (Math.abs(seconds - activeSeconds) > Math.max(2, activeSeconds * 0.02)) return undefined;
	const records = (messages.recordMesgs ?? [])
		.filter((record) => fitTime(record.timestamp))
		.sort((a, b) => Number(a.timestamp) - Number(b.timestamp));
	const bins = new Map<number, number>();
	let windowIndex = 0;
	for (let index = 1; index < records.length && windowIndex < windows.length; index++) {
		const record = records[index - 1];
		const from = Number(record.timestamp);
		const to = Number(records[index].timestamp);
		while (windowIndex < windows.length && windows[windowIndex][1] <= from) windowIndex++;
		const bpm = record.heartRate;
		if (!fitNumber(bpm) || bpm < 30 || bpm > 250 || to <= from || to - from > 15_000) continue;
		const window = windows[windowIndex];
		if (!window || from < window[0]) continue;
		const duration = (Math.min(to, window[1]) - from) / 1000;
		if (duration > 0) bins.set(bpm, (bins.get(bpm) ?? 0) + duration);
	}
	const coverage = [...bins.values()].reduce((sum, value) => sum + value, 0);
	if (!coverage || coverage < activeSeconds * 0.95) return undefined;
	return {
		seconds: activeSeconds,
		bins: [...bins],
		average: Math.round([...bins].reduce((sum, [bpm, time]) => sum + bpm * time, 0) / coverage)
	};
};
