import type { FitMessages, RecordMesg } from '@garmin/fitsdk';

type Point = { time: number; value: number };
export type FitSeries = { label: string; unit: string; points: (Point | null)[]; summary?: number };
const number = (value: unknown) =>
	typeof value === 'number' && Number.isFinite(value) ? value : undefined;

export const fitSeries = (messages: FitMessages, startedAt: string): FitSeries[] => {
	const start = Date.parse(startedAt);
	const session = messages.sessionMesgs?.[0];
	const records = messages.recordMesgs ?? [];
	const series = (
		label: string,
		unit: string,
		getValue: (record: RecordMesg) => number | undefined,
		summary?: number
	): FitSeries => ({
		label,
		unit,
		summary,
		points: records.map((record) => {
			const value = getValue(record);
			return record.timestamp instanceof Date && value !== undefined
				? { time: (record.timestamp.getTime() - start) / 60_000, value }
				: null;
		})
	});
	const isRunning = session?.sport === 'running';
	const speed = (record: RecordMesg) => number(record.enhancedSpeed ?? record.speed);
	const altitude = (record: RecordMesg) => {
		const meters = number(record.enhancedAltitude ?? record.altitude);
		return meters === undefined ? undefined : meters * 3.280839895;
	};
	const calories = series(
		'Calories',
		'kcal',
		(record) => number(record.calories),
		number(session?.totalCalories)
	);
	if (!calories.points.some(Boolean)) {
		const laps = messages.lapMesgs ?? [];
		// A lap calorie total is only meaningful alongside its own lap duration.
		if (laps.some((lap) => typeof lap.totalCalories === 'number')) {
			calories.label = 'Calories per lap';
			calories.points = laps.map((lap) =>
				lap.timestamp instanceof Date && typeof lap.totalCalories === 'number'
					? { time: (lap.timestamp.getTime() - start) / 60_000, value: lap.totalCalories }
					: null
			);
		}
	}
	return [
		isRunning
			? series('Pace', 'min/mi', (record) => {
					const value = speed(record);
					return value && value > 0 ? 1609.344 / 60 / value : undefined;
				})
			: series('Speed', 'mph', (record) => {
					const value = speed(record);
					return value === undefined ? undefined : value * 2.236936;
				}),
		series('Elevation', 'ft', altitude),
		series(
			'Heart rate',
			'bpm',
			(record) => {
				const hr = number(record.heartRate);
				return hr && hr > 0 ? hr : undefined;
			},
			number(session?.avgHeartRate)
		),
		series('Cadence', 'rpm', (record) => number(record.cadence), number(session?.avgCadence)),
		calories,
		series('Power', 'W', (record) => number(record.power), number(session?.avgPower)),
		series(
			'Temperature',
			'°C',
			(record) => number(record.temperature),
			number(session?.avgTemperature)
		),
		series('Distance', 'mi', (record) => {
			const meters = number(record.distance);
			return meters === undefined ? undefined : meters / 1609.344;
		})
	];
};

export const fitPlot = (points: FitSeries['points']) => {
	const bounds = { min: Infinity, max: -Infinity, end: 0 };
	for (const point of points) {
		if (!point) continue;
		bounds.min = Math.min(bounds.min, point.value);
		bounds.max = Math.max(bounds.max, point.value);
		bounds.end = Math.max(bounds.end, point.time);
	}
	if (bounds.min === Infinity) return null;
	const x = (time: number) => 6 + (Math.max(0, time) / (bounds.end || 1)) * 308;
	const y = (value: number) =>
		bounds.max === bounds.min ? 48 : 88 - ((value - bounds.min) / (bounds.max - bounds.min)) * 80;
	const path = points
		.map((point, index) =>
			point
				? `${points[index - 1] ? 'L' : 'M'}${x(point.time).toFixed(2)},${y(point.value).toFixed(2)}l0,0`
				: ''
		)
		.join('');
	return { ...bounds, path };
};
