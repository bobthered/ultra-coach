export type FitHeartRate = {
	seconds: number;
	bins: [number, number][];
	average: number;
};

const inRange = (value: unknown, min: number, max: number): value is number =>
	typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

const isFitHeartRate = (value: unknown): value is FitHeartRate => {
	if (!value || typeof value !== 'object') return false;
	const hr = value as FitHeartRate;
	return (
		inRange(hr.seconds, 0.001, 60_000_000) &&
		inRange(hr.average, 30, 250) &&
		Array.isArray(hr.bins) &&
		hr.bins.length > 0 &&
		hr.bins.length <= 221 &&
		hr.bins.every(
			(bin) =>
				Array.isArray(bin) &&
				bin.length === 2 &&
				inRange(bin[0], 30, 250) &&
				inRange(bin[1], 0.001, hr.seconds + 2)
		) &&
		hr.bins.reduce((sum, [, seconds]) => sum + seconds, 0) <= hr.seconds * 1.02 + 2
	);
};

export type FitSource = {
	format: 'fit';
	heartRate?: FitHeartRate;
	averageHeartRate?: number;
	minutes?: number;
	checksum: string;
	activityId: string;
	startedAt: string;
	fileName: string;
};

export const isFitSource = (value: unknown): value is FitSource => {
	if (!value || typeof value !== 'object') return false;
	const source = value as FitSource;
	return (
		source.format === 'fit' &&
		(source.heartRate === undefined || isFitHeartRate(source.heartRate)) &&
		(source.averageHeartRate === undefined || inRange(source.averageHeartRate, 30, 250)) &&
		(source.minutes === undefined || inRange(source.minutes, 0.01, 1000000)) &&
		typeof source.checksum === 'string' &&
		/^[a-f0-9]{64}$/.test(source.checksum) &&
		typeof source.activityId === 'string' &&
		source.activityId.startsWith('fit:') &&
		source.activityId.length <= 200 &&
		typeof source.startedAt === 'string' &&
		/^\d{4}-\d{2}-\d{2}T/.test(source.startedAt) &&
		Number.isFinite(Date.parse(source.startedAt)) &&
		typeof source.fileName === 'string' &&
		source.fileName.length > 0 &&
		source.fileName.length <= 255
	);
};
