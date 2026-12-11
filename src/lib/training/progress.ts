import { addDays, type Entry, type Week } from './training.ts';

export type ComponentMetric = 'miles' | 'gain' | 'strength';
export type ProgressMetric = ComponentMetric | 'overall';
export const progressCategories = [
	{ id: 'excessive', label: 'Excessive', minimum: 150, range: '150% and above' },
	{ id: 'optimized', label: 'Optimized', minimum: 100, range: '100% to under 150%' },
	{ id: 'maintaining', label: 'Maintaining', minimum: 80, range: '80% to under 100%' },
	{ id: 'resuming', label: 'Resuming/Performance', minimum: 50, range: '50% to under 80%' },
	{ id: 'decreasing', label: 'Decreasing', minimum: 0, range: '0% to under 50%' }
] as const;

export const progressCategory = (percent: number | null) =>
	percent !== null && Number.isFinite(percent) && percent >= 0
		? (progressCategories.find((category) => percent >= category.minimum) ?? null)
		: null;

export type PlanProgress = {
	week: Week;
	planned: number;
	fullPlanned: number;
	actual: number | null;
	percent: number | null;
	components?: { metric: ComponentMetric; progress: PlanProgress }[];
};

// Compare this week's actual work with sessions due through today, keeping the goal at 100%.
export const planProgress = (
	weeks: Week[],
	entries: Record<string, Entry>,
	today: string,
	metric: ProgressMetric
): PlanProgress[] => {
	if (metric === 'overall') {
		const metrics = ['miles', 'gain', 'strength'] as const;
		const series = metrics.map((component) => planProgress(weeks, entries, today, component));
		return weeks.map((week, index) => {
			const components = metrics.map((component, componentIndex) => ({
				metric: component,
				progress: series[componentIndex][index]
			}));
			const due = components.filter((component) => component.progress.percent !== null);
			const percent = due.length
				? due.reduce((sum, component) => sum + Math.min(100, component.progress.percent!), 0) /
					due.length
				: null;
			return {
				week,
				components,
				planned: due.length ? 100 : 0,
				fullPlanned: components.some((component) => component.progress.fullPlanned > 0) ? 100 : 0,
				actual: week.start > today ? null : (percent ?? 0),
				percent
			};
		});
	}
	const dates = weeks.flatMap((week) => week.sessions.map((session) => session.date)).sort();
	const start = dates[0] ?? weeks[0]?.start ?? today;
	const end = dates.at(-1) ?? today;
	const completed = Object.values(entries).filter(
		(entry) =>
			entry.status === 'done' &&
			!entry.isNoteOnly &&
			entry.date >= start &&
			entry.date <= end &&
			entry.date <= today
	);
	return weeks.map((week) => {
		const fullPlanned =
			metric === 'strength'
				? week.sessions.filter((session) => session.kind === 'strength').length
				: week[metric];
		const due = week.sessions.filter((session) => session.date <= today);
		const dueTotal = due.reduce(
			(sum, session) =>
				sum +
				(metric === 'strength'
					? Number(session.kind === 'strength')
					: session.kind === 'run'
						? session[metric]
						: 0),
			0
		);
		const planned =
			week.start <= today && today < addDays(week.start, 6)
				? metric === 'miles'
					? Math.round(dueTotal * 10) / 10
					: dueTotal
				: fullPlanned;
		const logs = completed.filter(
			(entry) => entry.date >= week.start && entry.date <= addDays(week.start, 6)
		);
		const actual =
			week.start > today
				? null
				: logs.reduce(
						(sum, entry) =>
							sum +
							(metric === 'strength'
								? Number(entry.kind === 'strength')
								: entry.kind === 'run'
									? entry[metric]
									: 0),
						0
					);
		return {
			week,
			planned,
			fullPlanned,
			actual,
			percent: actual !== null && planned > 0 ? (actual / planned) * 100 : null
		};
	});
};
