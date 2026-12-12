import { Encoder, type SessionMesg } from '@garmin/fitsdk';

export const fitFixture = (
	session: Partial<SessionMesg> = {},
	fileType = 'activity',
	isMultiple = false
) => {
	const start =
		session.startTime instanceof Date ? session.startTime : new Date('2026-12-10T15:58:40Z');
	const end =
		session.timestamp instanceof Date
			? session.timestamp
			: new Date(start.getTime() + Number(session.totalElapsedTime ?? 1800.1) * 1000);
	const encoder = new Encoder();
	const fileId = {
		mesgNum: 0,
		type: fileType,
		manufacturer: 'coros',
		productName: 'Synthetic test watch',
		timeCreated: end
	};
	encoder.writeMesg(fileId);
	const data = {
		mesgNum: 18,
		sport: 'running',
		subSport: 'indoorRunning',
		startTime: start,
		timestamp: end,
		totalTimerTime: 1800.09,
		totalElapsedTime: 1800.1,
		totalDistance: 5508.95,
		avgHeartRate: 130,
		totalAscent: 0,
		...session
	};
	encoder.writeMesg(data);
	for (const [index, speed] of [2.7, 3, 3.2].entries()) {
		const record = {
			mesgNum: 20,
			timestamp: new Date(start.getTime() + index * 60_000),
			speed,
			heartRate: 120 + index * 10,
			cadence: 80 + index
		};
		encoder.writeMesg(record);
	}
	if (isMultiple) encoder.writeMesg(data);
	const activity = {
		mesgNum: 34,
		timestamp: end,
		localTimestamp: end.getTime() / 1000 - 631065600 - 5 * 3600,
		numSessions: isMultiple ? 2 : 1,
		totalTimerTime: 1800.09,
		type: 'manual',
		event: 'activity',
		eventType: 'stop'
	};
	encoder.writeMesg(activity);
	return encoder.close();
};
