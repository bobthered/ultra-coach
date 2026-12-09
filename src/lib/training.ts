export type Profile = {
	raceName: string;
	raceMiles: number;
	raceGain: number;
	startDate: string;
	raceDate: string;
	weeklyMiles: number;
	weeklyGain: number;
	longestRun: number;
	peakMiles: number;
	peakGain: number;
	growthPercent: number;
	runDays: number;
	kettlebells: string;
	isConfirmed: boolean;
};

export type Session = {
	id: string;
	date: string;
	title: string;
	kind: 'run' | 'strength' | 'rest' | 'race';
	miles: number;
	gain: number;
	detail: string;
	workout?: 'A' | 'B';
};

export type Week = {
	index: number;
	start: string;
	phase: string;
	miles: number;
	gain: number;
	strengthSets: number;
	focus: string;
	sessions: Session[];
};

export type Entry = {
	isImportedNote?: boolean;
	date: string;
	title: string;
	kind: Session['kind'];
	status: 'done' | 'skipped';
	miles: number;
	gain: number;
	minutes: number;
	rpe: number;
	notes: string;
};

export type TrainingData = {
	version: 1;
	profile: Profile;
	entries: Record<string, Entry>;
	activities?: ImportedActivity[];
	lastSync?: string;
	stravaAthleteId?: number;
};

export type ImportedActivity = {
	id: string;
	date: string;
	title: string;
	kind: 'run' | 'strength' | 'hike' | 'other';
	miles: number;
	gain: number;
	minutes: number;
};

export const STORAGE_KEY = 'ultra-coach.training.v1';

export const parseDate = (value: string) => new Date(`${value}T12:00:00`);
export const dateKey = (date: Date) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const addDays = (value: string, count: number) => {
	const date = parseDate(value);
	date.setDate(date.getDate() + count);
	return dateKey(date);
};
export const mondayOf = (value: string) => addDays(value, -((parseDate(value).getDay() + 6) % 7));
export const daysBetween = (start: string, end: string) =>
	Math.round((parseDate(end).getTime() - parseDate(start).getTime()) / 86_400_000);
export const formatDate = (value: string, options?: Intl.DateTimeFormatOptions) =>
	parseDate(value).toLocaleDateString('en-US', options ?? { month: 'short', day: 'numeric' });

export const defaultProfile = (today = dateKey(new Date())): Profile => ({
	raceName: 'Spring trail ultra',
	raceMiles: 100,
	raceGain: 18000,
	startDate: mondayOf(today),
	raceDate: '2027-04-23',
	weeklyMiles: 25,
	weeklyGain: 1500,
	longestRun: 10,
	peakMiles: 55,
	peakGain: 10000,
	growthPercent: 7,
	runDays: 5,
	kettlebells: 'Add your available weights',
	isConfirmed: false
});

const isDate = (value: unknown): value is string =>
	typeof value === 'string' &&
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	Number.isFinite(parseDate(value).getTime()) &&
	dateKey(parseDate(value)) === value;
const isNumberInRange = (value: unknown, min: number, max: number): value is number =>
	typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

export const profileError = (profile: Profile): string => {
	if (typeof profile.raceName !== 'string' || profile.raceName.length > 100)
		return 'Use a goal name up to 100 characters.';
	if (!isNumberInRange(profile.raceMiles, 3, 200)) return 'Race distance must be 3–200 miles.';
	if (!isNumberInRange(profile.raceGain, 0, 100000)) return 'Race gain must be 0–100,000 ft.';
	if (!isNumberInRange(profile.peakGain, profile.weeklyGain, 50000))
		return 'Peak weekly gain must be at least your baseline and no more than 50,000 ft.';
	if (!isNumberInRange(profile.growthPercent, 0, 8))
		return 'Build progression must be 0–8%. This is a template setting, not an injury-risk threshold.';
	if (![4, 5, 6].includes(profile.runDays)) return 'Choose 4, 5, or 6 running days.';
	if (!isDate(profile.startDate) || !isDate(profile.raceDate)) return 'Enter valid dates.';
	const days = daysBetween(profile.startDate, profile.raceDate);
	if (days < 42 || days > 365) return 'Choose a start date 6–52 weeks before the race.';
	if (!isNumberInRange(profile.weeklyMiles, 5, 100)) return 'Weekly mileage must be 5–100 miles.';
	if (!isNumberInRange(profile.weeklyGain, 0, 30000)) return 'Weekly gain must be 0–30,000 ft.';
	if (!isNumberInRange(profile.longestRun, 1, Math.min(40, profile.weeklyMiles)))
		return 'Longest recent run must be 1–40 miles and no more than weekly mileage.';
	if (!isNumberInRange(profile.peakMiles, profile.weeklyMiles, 100))
		return 'Peak mileage must be at least your baseline and no more than 100 miles.';
	return '';
};

export const buildPlan = (profile: Profile): Week[] => {
	if (profileError(profile)) return [];
	const start = mondayOf(profile.startDate);
	const totalWeeks = Math.floor(daysBetween(start, mondayOf(profile.raceDate)) / 7) + 1;
	const taperWeeks = profile.raceMiles >= 50 ? 3 : 2;
	const buildWeeks = totalWeeks - taperWeeks;
	let previousBuild = profile.weeklyMiles;
	let previousGain = profile.weeklyGain;
	let previousLong = profile.longestRun;
	let peak = previousBuild;
	let peakGain = previousGain;
	const longCeiling =
		profile.raceMiles < 26.2
			? Math.max(10, profile.raceMiles)
			: Math.min(26, profile.raceMiles * 0.7);
	return Array.from({ length: totalWeeks }, (_, index) => {
		const weekStart = addDays(start, index * 7);
		const remaining = totalWeeks - index;
		const isTaper = remaining <= taperWeeks;
		const isRecovery = !isTaper && index % 4 === 3;
		const isRaceWeek = remaining === 1;
		if (!isTaper && !isRecovery && index > 0) {
			previousBuild = Math.min(
				profile.peakMiles,
				previousBuild * (1 + profile.growthPercent / 100)
			);
			// Gain progresses separately; do not force race density onto a flat baseline.
			previousGain = Math.min(profile.peakGain, previousGain + Math.max(200, previousGain * 0.1));
			previousLong = Math.min(longCeiling, previousLong * 1.08);
		}
		peak = Math.max(peak, previousBuild);
		peakGain = Math.max(peakGain, previousGain);
		const taperFactor = remaining === 3 ? 0.75 : remaining === 2 ? 0.5 : 0.18;
		const miles = Math.round(
			isTaper ? peak * taperFactor : previousBuild * (isRecovery ? 0.75 : 1)
		);
		const gain =
			Math.round((isTaper ? peakGain * taperFactor : previousGain * (isRecovery ? 0.6 : 1)) / 50) *
			50;
		const phase = isRaceWeek
			? 'Race week'
			: isTaper
				? 'Taper'
				: isRecovery
					? 'Recovery'
					: index < Math.ceil(buildWeeks / 3)
						? 'Foundation'
						: index < Math.ceil(buildWeeks * 0.7)
							? 'Build'
							: 'Race specific';
		const strengthSets = isTaper ? (remaining === 3 ? 2 : 0) : isRecovery || index < 2 ? 2 : 3;
		const focus = isRaceWeek
			? 'Arrive rested. No fitness chasing. Prepare kit, travel, and your pacing plan.'
			: isTaper
				? 'Reduce volume, keep easy rhythm. No heavy lifting or hard descents in the final two weeks.'
				: isRecovery
					? 'Absorb the work. Easy terrain, lighter kettlebells, and extra sleep. Do not make up missed miles.'
					: phase === 'Foundation'
						? 'Conversational running, consistent strength, and short controlled descents. Build the habit first.'
						: phase === 'Build'
							? 'Add sustained power hiking and controlled downhill exposure. Rehearse fueling on long runs.'
							: 'Practice race terrain, gear, and run–hike pacing. One familiar night segment, with a safe route and light.';
		const sessions: Session[] = [];
		const longMiles = Math.min(
			Math.round(miles * 0.36),
			Math.round(previousLong),
			Math.max(1, Math.round(longCeiling)),
			isTaper ? Math.round(miles * 0.32) : 26
		);
		const sundayMiles = Math.round(miles * 0.18);
		const tuesdayMiles = Math.round(miles * 0.15);
		const wednesdayMiles = profile.runDays >= 5 ? Math.round(miles * 0.14) : 0;
		const fridayMiles = profile.runDays === 6 ? Math.round(miles * 0.08) : 0;
		const thursdayMiles =
			miles - longMiles - sundayMiles - tuesdayMiles - wednesdayMiles - fridayMiles;
		const runMiles = [
			0,
			tuesdayMiles,
			wednesdayMiles,
			thursdayMiles,
			fridayMiles,
			longMiles,
			sundayMiles
		].map((distance) => Math.min(distance, Math.max(1, Math.round(previousLong))));
		const allocatedGain =
			Math.round(
				(gain * runMiles.reduce((sum, distance) => sum + distance, 0)) / Math.max(1, miles) / 50
			) * 50;
		const runGain = [
			0,
			Math.round((allocatedGain * 0.25) / 50) * 50,
			0,
			Math.round((allocatedGain * 0.15) / 50) * 50,
			0,
			Math.round((allocatedGain * 0.45) / 50) * 50,
			0
		];
		runGain[6] = Math.max(0, allocatedGain - runGain[1] - runGain[3] - runGain[5]);
		for (let day = 0; day < 7; day++) {
			const date = addDays(weekStart, day);
			if (date < profile.startDate || date > profile.raceDate) continue;
			const pushSession = (
				kind: Session['kind'],
				title: string,
				distance: number,
				elevation: number,
				detail: string,
				workout?: 'A' | 'B'
			) =>
				sessions.push({
					id: `${date}-${kind}${workout ?? ''}`,
					date,
					kind,
					title,
					miles: distance,
					gain: elevation,
					detail,
					workout
				});
			if (date === profile.raceDate) {
				pushSession(
					'race',
					profile.raceName || 'Goal race',
					profile.raceMiles,
					profile.raceGain,
					'Start conservatively. Hike climbs early, protect the quads, and use the fueling and gear you rehearsed.'
				);
				continue;
			}
			if (daysBetween(date, profile.raceDate) <= 6) {
				const daysToRace = daysBetween(date, profile.raceDate);
				if (daysToRace === 4 || daysToRace === 2)
					pushSession(
						'run',
						'Easy shakeout',
						Math.min(4, Math.max(1, Math.round(miles / 2))),
						0,
						'20–35 minutes easy at RPE 2–3. Stop fresh.'
					);
				else
					pushSession(
						'rest',
						'Rest & prepare',
						0,
						0,
						'Prioritize sleep, familiar meals, kit, and logistics. No last-minute training.'
					);
				continue;
			}
			if (!runMiles[day]) {
				pushSession(
					'rest',
					'Rest & mobility',
					0,
					0,
					'Rest, or 10–15 minutes of comfortable ankle and hip mobility. No catch-up workouts.'
				);
				continue;
			}
			const isEasyWeek = isRecovery || isTaper || index < 2;
			const title =
				day === 1
					? isEasyWeek
						? 'Easy rolling trails'
						: 'Uphill endurance'
					: day === 2
						? 'Easy aerobic run'
						: day === 3
							? 'Steady trail miles'
							: day === 5
								? 'Long trail run / hike'
								: 'Easy time on feet';
			const detail =
				day === 1
					? isEasyWeek
						? 'RPE 3–4. Comfortable conversation; hike steep grades.'
						: 'Warm up 15 min. Within the mileage, 4–6 × 3 min uphill at RPE 6, easy walk/jog down; cool down. Hike if form fades.'
					: day === 5
						? 'RPE 3–4; run–hike on race-like terrain. Cap at 5 hours even if mileage is unfinished. Practice familiar fuel and fluids; log what worked. Add gentle descents gradually, never downhill sprints.'
						: day === 6
							? 'RPE 2–3. Easy run–hike on tired legs only if recovered enough. Shorten or walk if gait changes or soreness persists.'
							: day === 4
								? 'Short recovery run'
								: day === 3
									? 'RPE 3–4. Include relaxed power hiking and short, controlled descents. Keep it easy before strength.'
									: 'RPE 3–4. Full-sentence effort on forgiving terrain. The purpose is aerobic volume, not pace.';
			pushSession('run', title, runMiles[day], runGain[day], detail);
			if (strengthSets && (day === 1 || day === 3))
				pushSession(
					'strength',
					day === 1 ? 'Kettlebell A · climbing' : 'Kettlebell B · descending',
					0,
					0,
					`${strengthSets} sets per exercise. 30–40 min after running, ideally separated by several hours. Leave 2–3 reps in reserve.`,
					day === 1 ? 'A' : 'B'
				);
		}
		return {
			index,
			start: weekStart,
			phase,
			miles: sessions
				.filter((session) => session.kind === 'run')
				.reduce((sum, session) => sum + session.miles, 0),
			gain: sessions
				.filter((session) => session.kind === 'run')
				.reduce((sum, session) => sum + session.gain, 0),
			strengthSets,
			focus,
			sessions
		};
	});
};

export const strengthWorkouts = [
	{
		id: 'A',
		name: 'Climb with strength',
		subtitle: 'Tuesday · squat, hinge, carry',
		exercises: [
			{
				name: 'Goblet squat',
				dose: '6–8 reps',
				cue: 'Hold the bell at the chest; sit between the hips. Smooth, strong ascent.'
			},
			{
				name: 'Kettlebell step-up',
				dose: '6–8 / side',
				cue: 'Use a stable, low step. Drive through the whole foot; avoid pushing off the trailing leg.'
			},
			{
				name: 'Kettlebell deadlift',
				dose: '6–8 reps',
				cue: 'Hinge at the hips, brace the trunk, keep the bell close. Finish tall without leaning back.'
			},
			{
				name: 'Weighted calf raise',
				dose: '10–15 / side',
				cue: 'Use a support for balance. Rise fully, then lower for 3 seconds; start on level ground.'
			},
			{
				name: 'Suitcase carry',
				dose: '30–45 sec / side',
				cue: 'Walk tall with one bell. Keep hips level and avoid leaning toward or away from the weight.'
			}
		]
	},
	{
		id: 'B',
		name: 'Own the descent',
		subtitle: 'Thursday · single-leg control, calves, trunk',
		exercises: [
			{
				name: 'Kettlebell split squat',
				dose: '6–8 / side',
				cue: 'Lower for 3 seconds with a stable front knee. Use a shallow, comfortable range at first.'
			},
			{
				name: 'Controlled step-down',
				dose: '6–8 / side',
				cue: 'From a low, stable step, lower the free heel slowly. Start bodyweight; add a light bell only when controlled.'
			},
			{
				name: 'Supported single-leg RDL',
				dose: '6–8 / side',
				cue: 'Hold a support; hinge with square hips and a soft knee. Keep the weight close to the standing leg.'
			},
			{
				name: 'Seated bent-knee calf raise',
				dose: '12–15 / side',
				cue: 'Sit with the bell padded on the thigh, knee bent. Lift the heel and lower slowly.'
			},
			{
				name: 'Kettlebell front-rack march',
				dose: '30–45 sec / side',
				cue: 'Hold one bell in the rack; alternate slow knee lifts without arching the back.'
			}
		]
	}
] as const;

export const parseBackup = (raw: string): TrainingData => {
	const value: unknown = JSON.parse(raw);
	if (!value || typeof value !== 'object') throw new Error('Invalid backup.');
	const data = value as Partial<TrainingData>;
	// Additive migration for backups saved before goals became configurable.
	if (data.profile && typeof data.profile === 'object') {
		const defaults = defaultProfile('2026-12-09');
		data.profile = {
			...data.profile,
			raceName: data.profile.raceName ?? defaults.raceName,
			raceMiles: data.profile.raceMiles ?? defaults.raceMiles,
			raceGain: data.profile.raceGain ?? defaults.raceGain,
			peakGain: data.profile.peakGain ?? Math.max(defaults.peakGain, data.profile.weeklyGain ?? 0),
			growthPercent: data.profile.growthPercent ?? defaults.growthPercent,
			runDays: data.profile.runDays ?? defaults.runDays
		};
	}
	if (
		data.version !== 1 ||
		!data.profile ||
		typeof data.profile.kettlebells !== 'string' ||
		typeof data.profile.isConfirmed !== 'boolean' ||
		profileError(data.profile) ||
		!data.entries ||
		typeof data.entries !== 'object' ||
		Array.isArray(data.entries)
	)
		throw new Error('This file is not a valid Ultra Coach v1 backup.');
	const entries: Record<string, Entry> = {};
	for (const [id, entry] of Object.entries(data.entries)) {
		if (
			!/^\d{4}-\d{2}-\d{2}-(run|strength[AB]|rest|race)$/.test(id) ||
			!entry ||
			!isDate(entry.date) ||
			!id.startsWith(entry.date) ||
			typeof entry.title !== 'string' ||
			!['run', 'strength', 'rest', 'race'].includes(entry.kind) ||
			!['done', 'skipped'].includes(entry.status) ||
			!isNumberInRange(entry.miles, 0, 200) ||
			!isNumberInRange(entry.gain, 0, 100000) ||
			!isNumberInRange(entry.minutes, 0, 10000) ||
			!isNumberInRange(entry.rpe, 1, 10) ||
			(entry.isImportedNote !== undefined && typeof entry.isImportedNote !== 'boolean') ||
			typeof entry.notes !== 'string'
		)
			throw new Error('A workout entry in this backup is invalid.');
		entries[id] = { ...entry };
	}
	if (
		data.activities !== undefined &&
		(!Array.isArray(data.activities) || !data.activities.every(isImportedActivity))
	)
		throw new Error('Imported activities are invalid.');
	if (
		data.lastSync !== undefined &&
		(typeof data.lastSync !== 'string' || !Number.isFinite(Date.parse(data.lastSync)))
	)
		throw new Error('Sync timestamp is invalid.');
	if (data.stravaAthleteId !== undefined && !Number.isSafeInteger(data.stravaAthleteId))
		throw new Error('Invalid athlete identifier.');
	return {
		version: 1,
		profile: { ...data.profile },
		entries,
		...(data.activities ? { activities: data.activities } : {}),
		...(data.lastSync ? { lastSync: data.lastSync } : {}),
		...(data.stravaAthleteId ? { stravaAthleteId: data.stravaAthleteId } : {})
	};
};

export const isImportedActivity = (value: unknown): value is ImportedActivity => {
	if (!value || typeof value !== 'object') return false;
	const activity = value as ImportedActivity;
	return (
		typeof activity.id === 'string' &&
		/^strava-\d+$/.test(activity.id) &&
		isDate(activity.date) &&
		typeof activity.title === 'string' &&
		['run', 'hike', 'strength', 'other'].includes(activity.kind) &&
		isNumberInRange(activity.miles, 0, 1000) &&
		isNumberInRange(activity.gain, 0, 200000) &&
		isNumberInRange(activity.minutes, 0, 50000)
	);
};

export const sessionActivities = (session: Session, activities: ImportedActivity[]) =>
	activities.filter(
		(activity) =>
			activity.date === session.date &&
			(session.kind === 'run' || session.kind === 'race'
				? activity.kind === 'run' || activity.kind === 'hike'
				: session.kind === 'strength' && activity.kind === 'strength')
	);

export const recordedTotals = (entries: Entry[], activities: ImportedActivity[]) => {
	const endurance = activities.filter(
		(activity) => activity.kind === 'run' || activity.kind === 'hike'
	);
	const manual = entries.filter(
		(entry) =>
			entry.status === 'done' &&
			!entry.isImportedNote &&
			(entry.kind === 'run' || entry.kind === 'race') &&
			!endurance.some((activity) => activity.date === entry.date)
	);
	return {
		miles: [...manual, ...endurance].reduce((sum, item) => sum + item.miles, 0),
		gain: [...manual, ...endurance].reduce((sum, item) => sum + item.gain, 0)
	};
};

export const activityBaseline = (activities: ImportedActivity[], today: string) => {
	const end = mondayOf(today);
	const start = addDays(end, -42);
	const recent = activities.filter(
		(activity) =>
			(activity.kind === 'run' || activity.kind === 'hike') &&
			activity.date >= start &&
			activity.date < end
	);
	return {
		start,
		end: addDays(end, -1),
		weeklyMiles: Math.round(recent.reduce((sum, activity) => sum + activity.miles, 0) / 6),
		weeklyGain: Math.round(recent.reduce((sum, activity) => sum + activity.gain, 0) / 6 / 50) * 50,
		longestRun: Math.round(
			Math.max(
				0,
				...activities
					.filter(
						(activity) =>
							activity.kind === 'run' &&
							activity.date >= addDays(today, -30) &&
							activity.date <= today
					)
					.map((activity) => activity.miles)
			)
		)
	};
};
