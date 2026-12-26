import { isRoutine, type Routine } from './routines.ts';
import { isAddedWorkouts } from './added-workouts.ts';
import { isFitSource, type FitSource } from './fit-source.ts';
import {
	isHeartRateSettings,
	isTrainingLoadGoals,
	type HeartRateSettings,
	type TrainingLoadGoals
} from './training-load.ts';
import { isGuidedDraft, isGuidedSummary, type GuidedDraft, type GuidedSummary } from './guided.ts';
import { isStrengthSettings, type StrengthSettings } from './strength-settings.ts';
export type Profile = {
	plannedRunHrr?: number;
	plannedStrengthHrr?: number;
	raceName: string;
	raceMiles: number;
	raceGain: number;
	startDate: string;
	raceDate: string;
	weeklyMiles: number;
	weeklyGain: number;
	longestRun: number;
	peakMiles: number;
	targetMode: 'suggested' | 'manual';
	goalFocus: 'finish' | 'strong';
	peakRunHours: number;
	trailPace: number;
	peakGain: number;
	growthPercent: number;
	runDays: number;
	strengthDays: number;
	weekdayRunMode: 'outdoor' | 'treadmill';
	treadmillMaxIncline: number;
	kettlebells: string;
	isConfirmed: boolean;
};

export type Session = {
	activityMode?: 'run' | 'walk' | 'ruck';
	plannedLoad?: number;
	plannedMinutes?: number;
	plannedHrr?: number;
	id: string;
	date: string;
	title: string;
	kind: 'run' | 'strength' | 'rest' | 'race' | 'other';
	miles: number;
	gain: number;
	detail: string;
	routine?: Routine;
	workout?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
	strengthStyle?: 'main' | 'support';
	sets?: number;
	surface?: 'outdoor' | 'treadmill';
};

export type Week = {
	plannedLoad?: number;
	loadGoalSource?: 'plan' | 'override';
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
	importedActivity?: FitSource;
	activityMode?: 'run' | 'walk' | 'ruck';
	packWeightLb?: number;
	averageHeartRate?: number;
	heartRateReference?: HeartRateSettings;
	guided?: GuidedSummary;
	isNoteOnly?: boolean;
	date: string;
	title: string;
	kind: Session['kind'] | 'other';
	status: 'done' | 'skipped';
	miles: number;
	gain: number;
	minutes: number;
	notes: string;
	surface?: 'outdoor' | 'treadmill';
	treadmillIncline?: number;
	isGainEstimated?: boolean;
};

export type RacePlan = {
	id: string;
	profile: Profile;
	trainingLoadGoals?: TrainingLoadGoals;
	strengthSettings?: StrengthSettings;
	overrides?: Routine[];
};
export type TrainingData = {
	raceId?: string;
	otherRaces?: RacePlan[];

	routines?: Routine[];
	addedWorkouts?: Record<string, Session>;
	trainingLoadGoals?: TrainingLoadGoals;
	heartRateSettings?: HeartRateSettings;
	strengthSettings?: StrengthSettings;
	guidedDraft?: GuidedDraft | null;
	version: 1;
	profile: Profile;
	entries: Record<string, Entry>;
};

type LegacyActivity = {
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
	raceDate: today > '2027-03-08' ? addDays(today, 140) : '2027-04-23',
	weeklyMiles: 25,
	weeklyGain: 1500,
	longestRun: 10,
	peakMiles: 55,
	targetMode: 'suggested',
	goalFocus: 'strong',
	peakRunHours: 16,
	trailPace: 15,
	peakGain: 10000,
	growthPercent: 7,
	runDays: 5,
	strengthDays: 2,
	weekdayRunMode: 'treadmill',
	treadmillMaxIncline: 12,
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
	if (
		[profile.plannedRunHrr, profile.plannedStrengthHrr].some(
			(value) => value !== undefined && !isNumberInRange(value, 10, 90)
		)
	)
		return 'Planned HR intensity must be 10–90% of heart-rate reserve.';
	if (!['outdoor', 'treadmill'].includes(profile.weekdayRunMode))
		return 'Choose a weekday running surface.';
	if (!isNumberInRange(profile.treadmillMaxIncline, 0, 30))
		return 'Treadmill maximum incline must be 0–30%.';
	if (typeof profile.raceName !== 'string' || profile.raceName.length > 100)
		return 'Use a goal name up to 100 characters.';
	if (!isNumberInRange(profile.raceMiles, 3, 200)) return 'Race distance must be 3–200 miles.';
	if (!isNumberInRange(profile.raceGain, 0, 100000)) return 'Race gain must be 0–100,000 ft.';
	if (!isNumberInRange(profile.peakGain, 0, 50000)) return 'Peak weekly gain must be 0–50,000 ft.';
	if (!['suggested', 'manual'].includes(profile.targetMode))
		return 'Choose suggested or manual targets.';
	if (!['finish', 'strong'].includes(profile.goalFocus))
		return 'Choose a finish or performance goal.';
	if (!isNumberInRange(profile.peakRunHours, 1, 60))
		return 'Available running time must be 1–60 hours per week.';
	if (!isNumberInRange(profile.trailPace, 5, 40))
		return 'Typical trail run–hike pace must be 5–40 minutes per mile.';
	if (profile.targetMode === 'suggested' && (profile.peakRunHours * 60) / profile.trailPace < 5)
		return 'Available time supports fewer than 5 miles/week at this pace; this running template cannot fit those inputs.';
	if (!isNumberInRange(profile.growthPercent, 0, 8))
		return 'Build progression must be 0–8%. This is a template setting, not an injury-risk threshold.';
	if (![4, 5, 6, 7].includes(profile.runDays)) return 'Choose 4–7 running days.';
	if (!Number.isInteger(profile.strengthDays) || !isNumberInRange(profile.strengthDays, 0, 7))
		return 'Choose 0–7 strength days.';
	if (!isDate(profile.startDate) || !isDate(profile.raceDate)) return 'Enter valid dates.';
	const days = daysBetween(profile.startDate, profile.raceDate);
	if (days < 42 || days > 365) return 'Choose a start date 6–52 weeks before the race.';
	if (!isNumberInRange(profile.weeklyMiles, 5, 100)) return 'Weekly mileage must be 5–100 miles.';
	if (!isNumberInRange(profile.weeklyGain, 0, 30000)) return 'Weekly gain must be 0–30,000 ft.';
	if (!isNumberInRange(profile.longestRun, 1, Math.min(40, profile.weeklyMiles)))
		return 'Longest recent run must be 1–40 miles and no more than weekly mileage.';
	if (!isNumberInRange(profile.peakMiles, 5, 100)) return 'Peak mileage must be 5–100 miles.';
	return '';
};

const roundMiles = (value: number) => Math.round(value * 10) / 10;

// Grade is rise / horizontal run; treadmill distance is treated as belt distance.
export const treadmillRise = (distance: number, incline: number) => {
	const grade = incline / 100;
	return (distance * grade) / Math.sqrt(1 + grade * grade);
};

export const treadmillGain = (miles: number, incline: number) =>
	Math.round(treadmillRise(miles * 5280, incline));

const treadmillPrescription = (distance: number, gain: number, maximum: number) => {
	const riseRatio = Math.min(0.99, gain / Math.max(1, distance * 5280));
	const required = (100 * riseRatio) / Math.sqrt(1 - riseRatio * riseRatio);
	const incline = Math.min(maximum, Math.round(required * 10) / 10);
	const estimate = treadmillGain(distance, incline);
	return `Treadmill: aim for about ${incline}% distance-weighted average incline over the planned miles (about ${estimate} ft estimated ascent). Adjust speed or hike to preserve the prescribed effort; warm-up and recovery stay easy. ${required > maximum ? `Your ${maximum}% machine limit cannot reproduce this session's ${gain} ft target. Record what you do; do not add mileage to chase the gap. ` : ''}Incline is an ascent estimate, not downhill or technical-trail practice.`;
};
const strengthDayOrder = [1, 3, 0, 2, 4, 6, 5];
const dayWorkouts = ['C', 'A', 'D', 'B', 'E', 'F', 'G'] as const;

const distributeMileage = (total: number, count: number, recentLong: number, longCap: number) => {
	const active =
		count === 4
			? [1, 3, 5, 6]
			: count === 5
				? [1, 2, 3, 5, 6]
				: count === 6
					? [1, 2, 3, 4, 5, 6]
					: [0, 1, 2, 3, 4, 5, 6];
	const weights = [0.06, 0.15, 0.14, 0.17, 0.08, 0.36, 0.18];
	const sum = active.reduce((value, day) => value + weights[day], 0);
	const tenths = Math.round(total * 10);
	const caps = weights.map((_, day) =>
		Math.max(1, Math.floor(Math.min(recentLong, day === 5 ? longCap : recentLong) * 10))
	);
	const allocated = weights.map((weight, day) =>
		active.includes(day) ? Math.min(caps[day], Math.floor((tenths * weight) / sum)) : 0
	);
	let remaining = tenths - allocated.reduce((value, distance) => value + distance, 0);
	// Spread rounding and capped-long-run remainders across days; never exceed a daily cap.
	while (remaining > 0) {
		let isAllocated = false;
		for (const day of active) {
			if (remaining > 0 && allocated[day] < caps[day]) {
				allocated[day]++;
				remaining--;
				isAllocated = true;
			}
		}
		if (!isAllocated) break;
	}
	return allocated.map((distance) => distance / 10);
};

const buildPlanCore = (profile: Profile): Week[] => {
	if (profileError(profile)) return [];
	const start = mondayOf(profile.startDate);
	const totalWeeks = Math.floor(daysBetween(start, mondayOf(profile.raceDate)) / 7) + 1;
	const taperWeeks = profile.raceMiles >= 50 ? 3 : 2;
	const buildWeeks = totalWeeks - taperWeeks;
	let previousBuild = Math.min(profile.weeklyMiles, profile.peakMiles);
	let previousGain = Math.min(profile.weeklyGain, profile.peakGain);
	let previousLong = profile.longestRun;
	let peak = previousBuild;
	let peakGain = previousGain;
	const longCeiling = Math.min(
		300 / profile.trailPace,
		profile.raceMiles < 26.2
			? Math.max(10, profile.raceMiles)
			: Math.min(26, profile.raceMiles * 0.7)
	);
	previousLong = Math.min(previousLong, longCeiling);
	const strengthDays = strengthDayOrder.slice(0, profile.strengthDays);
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
			previousGain = Math.min(profile.peakGain, previousGain + Math.max(200, previousGain * 0.1));
			previousLong = Math.min(longCeiling, previousLong * 1.08);
		}
		peak = Math.max(peak, previousBuild);
		peakGain = Math.max(peakGain, previousGain);
		const taperFactor = remaining === 3 ? 0.75 : remaining === 2 ? 0.5 : 0.18;
		const miles = Math.floor(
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
		const strengthSets = isTaper
			? remaining === 3
				? 2
				: 0
			: isRecovery || index < 2 || phase === 'Race specific'
				? 2
				: 3;
		const focus = isRaceWeek
			? 'Arrive rested. No fitness chasing. Prepare kit, travel, and pacing.'
			: isTaper
				? 'Reduce the load. Main weighted sessions stop in the final two weeks; support work is brief and optional.'
				: isRecovery
					? 'Absorb the work. Lower mileage, lighter strength, and extra sleep. No catch-up workouts.'
					: phase === 'Foundation'
						? 'Conversational running, consistent strength, and gradually introduced descents.'
						: phase === 'Build'
							? 'Build easy volume and sustained power hiking. Rehearse fueling on long runs.'
							: 'Practice race terrain, gear, and run–hike pacing. Maintain strength with less lifting volume.';
		const runMiles = distributeMileage(
			miles,
			profile.runDays,
			previousLong,
			Math.min(longCeiling, previousLong, isTaper ? miles * 0.32 : 26)
		);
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
		const sessions: Session[] = [];
		for (let day = 0; day < 7; day++) {
			const date = addDays(weekStart, day);
			if (date < profile.startDate || date > profile.raceDate) continue;
			const pushSession = (
				kind: Session['kind'],
				title: string,
				distance: number,
				elevation: number,
				detail: string,
				workout?: Session['workout'],
				strengthStyle?: Session['strengthStyle'],
				sets?: number
			) => {
				const isTreadmill = kind === 'run' && day < 5 && profile.weekdayRunMode === 'treadmill';
				const treadmillTitle = title
					.replace('rolling trails', 'treadmill miles')
					.replace('trail miles', 'treadmill miles');
				return sessions.push({
					id: `${date}-${kind}${workout ?? ''}`,
					date,
					kind,
					title: !isTreadmill
						? title
						: treadmillTitle.includes('treadmill')
							? treadmillTitle
							: `${treadmillTitle} · treadmill`,
					miles: distance,
					gain: elevation,
					detail: isTreadmill
						? `${detail} ${treadmillPrescription(distance, elevation, profile.treadmillMaxIncline)}`
						: detail,
					...(kind === 'run'
						? { surface: isTreadmill ? ('treadmill' as const) : ('outdoor' as const) }
						: {}),
					workout,
					strengthStyle,
					sets
				});
			};
			if (date === profile.raceDate) {
				pushSession(
					'race',
					profile.raceName || 'Goal race',
					profile.raceMiles,
					profile.raceGain,
					'Start conservatively. Use the pacing, gear, and fueling you rehearsed.'
				);
				continue;
			}
			const daysToRace = daysBetween(date, profile.raceDate);
			const isFinalWeek = daysToRace <= 6;
			const isMainStrength = day === 1 || day === 3;
			const isStrengthDay =
				strengthDays.includes(day) &&
				(isMainStrength ? strengthSets > 0 && !isFinalWeek : daysToRace >= 3);
			if (isFinalWeek) {
				if (daysToRace === 4 || daysToRace === 2)
					pushSession(
						'run',
						'Easy shakeout',
						Math.min(4, Math.max(1, Math.round(miles / 2))),
						0,
						'20–35 minutes easy. Stop fresh.'
					);
				else if (!isStrengthDay)
					pushSession(
						'rest',
						'Rest & prepare',
						0,
						0,
						'Sleep, familiar meals, kit, and logistics. No last-minute training.'
					);
			} else if (runMiles[day] > 0) {
				const isEasyWeek = isRecovery || isTaper || index < 2;
				const title =
					day === 0 || day === 4
						? 'Short recovery run'
						: day === 1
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
					day === 0 || day === 4
						? 'Recovery effort. Short and genuinely easy. Seven days spreads volume; it does not add mileage. Replace with rest if recovery slips.'
						: day === 1
							? isEasyWeek
								? 'Easy aerobic effort. Comfortable conversation; hike steep grades.'
								: 'Warm up 15 min. Within the mileage, 4–6 × 3 min uphill at controlled hard effort with easy recovery. Shorten reps if the total run cannot include a warm-up and cool-down.'
							: day === 5
								? 'Easy aerobic effort. Run–hike on race-like terrain. Cap at 5 hours. Rehearse fuel and fluids. Add controlled descents gradually; do not force both time and mileage.'
								: day === 6
									? 'Recovery effort. Easy time on feet only if recovered enough. Shorten, walk, or rest if gait changes or soreness persists.'
									: 'Easy aerobic effort, full sentences. Comfortable aerobic miles; use terrain you can recover from.';
				pushSession('run', title, runMiles[day], runGain[day], detail);
			} else if (!isStrengthDay)
				pushSession(
					'rest',
					'Rest & mobility',
					0,
					0,
					'Rest, or comfortable ankle and hip mobility. No catch-up workouts.'
				);
			if (isStrengthDay) {
				const sets = isMainStrength ? strengthSets : isRecovery || isTaper ? 1 : 2;
				const workout = dayWorkouts[day];
				pushSession(
					'strength',
					isMainStrength
						? day === 1
							? 'Kettlebell A · climbing'
							: 'Kettlebell B · descending'
						: `Support ${workout} · ${day === 0 || day === 4 ? 'upper body & trunk' : day === 2 ? 'ankles & stability' : 'short strength practice'}`,
					0,
					0,
					isMainStrength
						? `${sets} sets per exercise, 30–40 min. After running, ideally separated by several hours. Leave 2–3 reps in reserve.`
						: `${sets} easy sets, 8–15 min. Light resistance and controlled trunk/stability work; leave at least 4 reps in reserve. Stop before fatigue. These are not extra heavy leg days.`,
					workout,
					isMainStrength ? 'main' : 'support',
					sets
				);
			}
		}
		return {
			index,
			start: weekStart,
			phase,
			miles: roundMiles(
				sessions
					.filter((session) => session.kind === 'run')
					.reduce((sum, session) => sum + session.miles, 0)
			),
			gain: sessions
				.filter((session) => session.kind === 'run')
				.reduce((sum, session) => sum + session.gain, 0),
			strengthSets,
			focus,
			sessions
		};
	});
};

export type TrainingSuggestion = {
	referenceMiles: number;
	referenceGain: number;
	peakMiles: number;
	peakGain: number;
	peakRunHours: number;
	mainStrengthDays: number;
	supportDays: number;
	mileageGap: number;
	gainGap: number;
	weeksAtReference: number;
	specificHoursWeeks: number;
	reasons: string[];
};

export const recommendationSources = [
	{
		title: 'Marathon Handbook · 100-mile finish plan (58-mile peak)',
		url: 'https://marathonhandbook.com/wp-content/uploads/100-Mile-Training-Plan-Just-Finish-Miles.pdf'
	},
	{
		title: 'SWAP · intermediate/advanced 100-mile plan (50–110-mile peak range)',
		url: 'https://img1.wsimg.com/blobby/go/aed1457d-022a-41ed-950c-f06374c6ea2b/100%20Mile%20Race%20SWAP%20Plan.pdf'
	},
	{
		title: 'Hoffman & Fogard · 100-mile finishers (about 80-mile median peak)',
		url: 'https://www.wser.org/wp-content/uploads/research/Hoffman-Fogard.-Int-J-Sports-Physiol-Perform-2011.pdf'
	},
	{
		title: 'CTS / Jason Koop · consistent training time for 100 miles',
		url: 'https://trainright.com/how-much-do-you-need-to-train-for-a-100-mile-ultramarathon/'
	},
	{
		title: 'Strength frequency · running-economy systematic review',
		url: 'https://pubmed.ncbi.nlm.nih.gov/26694507/'
	}
] as const;

export const suggestTraining = (profile: Profile): TrainingSuggestion | null => {
	const tiers =
		profile.raceMiles <= 13.1
			? [30, 40]
			: profile.raceMiles <= 26.2
				? [40, 55]
				: profile.raceMiles <= 40
					? [45, 60]
					: profile.raceMiles <= 62.2
						? [55, 70]
						: profile.raceMiles <= 110
							? [60, 80]
							: [65, 80];
	const referenceMiles = Math.min(
		100,
		Math.max(profile.weeklyMiles, tiers[profile.goalFocus === 'strong' ? 1 : 0])
	);
	const hoursCap = Math.floor((profile.peakRunHours * 60) / profile.trailPace);
	// A terrain-specific planning heuristic, not a published elevation prescription.
	const referenceGain = Math.min(
		50000,
		Math.round((referenceMiles * profile.raceGain) / profile.raceMiles / 50) * 50
	);
	const candidate = {
		...profile,
		targetMode: 'manual' as const,
		peakMiles: Math.min(referenceMiles, hoursCap),
		peakGain: referenceGain
	};
	if (profileError(candidate)) return null;
	const weeks = buildPlanCore(candidate);
	const buildWeeks = weeks.filter((week) => !['Taper', 'Race week'].includes(week.phase));
	const peakMiles = Math.floor(Math.max(5, ...buildWeeks.map((week) => week.miles)));
	const peakGain = Math.max(0, ...buildWeeks.map((week) => week.gain));
	const mainStrengthDays = 2;
	const reasons = [
		`Goal reference: ${referenceMiles} mi/week. ${profile.raceMiles >= 75 && profile.raceMiles <= 110 ? 'The 60-mile finish reference rounds the published 58-mile example; the 80-mile performance reference also aligns with an observational median. These are app choices, not research minimums.' : 'This distance tier is an app extrapolation, not a validated race-distance formula.'}`,
		`Available time: ${profile.peakRunHours} run/hike hours at ${profile.trailPace} min/mi allows about ${hoursCap} miles. This estimate depends on your actual terrain pace; strength time is additional.`,
		'Buildable mileage is simulated from your baseline, recent long run, cutbacks, and time to race. Frequency redistributes that volume rather than increasing it.',
		'Elevation reference matches the course’s average gain per mile; it is a specificity heuristic, not a study-derived requirement. Progression can leave a substantial terrain gap.',
		`Recommended: 2 main weighted sessions. Your selection schedules ${Math.min(2, profile.strengthDays)} main sessions plus ${Math.max(0, profile.strengthDays - mainStrengthDays)} light support days. Evidence supports main strength work around 2–3 times weekly; daily support is an app-designed option, not a proven superior protocol.`
	];
	return {
		referenceMiles,
		referenceGain,
		peakMiles,
		peakGain,
		peakRunHours: roundMiles((peakMiles * profile.trailPace) / 60),
		mainStrengthDays,
		supportDays: Math.max(0, profile.strengthDays - mainStrengthDays),
		mileageGap: roundMiles(Math.max(0, referenceMiles - peakMiles)),
		gainGap: Math.max(0, referenceGain - peakGain),
		weeksAtReference: buildWeeks.filter((week) => week.miles >= referenceMiles * 0.9).length,
		specificHoursWeeks: weeks
			.slice(-9, -3)
			.filter((week) => (week.miles * profile.trailPace) / 60 >= 9).length,
		reasons
	};
};

export const resolvePlanProfile = (profile: Profile): Profile => {
	if (profile.targetMode !== 'suggested') return profile;
	const suggestion = suggestTraining(profile);
	return suggestion
		? { ...profile, peakMiles: suggestion.peakMiles, peakGain: suggestion.peakGain }
		: profile;
};

export const buildPlan = (profile: Profile): Week[] => buildPlanCore(resolvePlanProfile(profile));
export { strengthWorkouts } from './strength.ts';

const isRaceId = (id: string) => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id);
const isRacePlan = (race: RacePlan) =>
	Boolean(
		race &&
		isRaceId(race.id) &&
		race.profile &&
		typeof race.profile.kettlebells === 'string' &&
		typeof race.profile.isConfirmed === 'boolean' &&
		!profileError(race.profile) &&
		(race.trainingLoadGoals === undefined || isTrainingLoadGoals(race.trainingLoadGoals)) &&
		(race.strengthSettings === undefined || isStrengthSettings(race.strengthSettings)) &&
		(race.overrides === undefined ||
			(Array.isArray(race.overrides) &&
				race.overrides.every((r) => isRoutine(r) && /^routine-plan-[A-G]$/.test(r.id)) &&
				new Set(race.overrides.map((r) => r.id)).size === race.overrides.length))
	);
export const parseBackup = (raw: string): TrainingData => {
	const value: unknown = JSON.parse(raw);
	if (!value || typeof value !== 'object') throw new Error('Invalid backup.');
	const data = value as Partial<TrainingData> & { activities?: unknown };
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
			runDays: data.profile.runDays ?? defaults.runDays,
			strengthDays: data.profile.strengthDays ?? defaults.strengthDays,
			targetMode: data.profile.targetMode ?? 'manual',
			goalFocus: data.profile.goalFocus ?? defaults.goalFocus,
			peakRunHours: data.profile.peakRunHours ?? defaults.peakRunHours,
			trailPace: data.profile.trailPace ?? defaults.trailPace,
			weekdayRunMode: data.profile.weekdayRunMode ?? 'outdoor',
			treadmillMaxIncline: data.profile.treadmillMaxIncline ?? defaults.treadmillMaxIncline
		};
	}
	if (
		data.version !== 1 ||
		(data.raceId !== undefined && !isRaceId(data.raceId)) ||
		(data.otherRaces !== undefined &&
			(!Array.isArray(data.otherRaces) ||
				!data.otherRaces.every(isRacePlan) ||
				new Set([data.raceId ?? 'original', ...data.otherRaces.map((r) => r.id)]).size !==
					data.otherRaces.length + 1)) ||
		(data.routines !== undefined &&
			(!Array.isArray(data.routines) ||
				!data.routines.every(isRoutine) ||
				new Set(data.routines.map((r) => r.id)).size !== data.routines.length)) ||
		(data.addedWorkouts !== undefined && !isAddedWorkouts(data.addedWorkouts)) ||
		(data.trainingLoadGoals !== undefined && !isTrainingLoadGoals(data.trainingLoadGoals)) ||
		(data.heartRateSettings !== undefined && !isHeartRateSettings(data.heartRateSettings)) ||
		(data.strengthSettings !== undefined && !isStrengthSettings(data.strengthSettings)) ||
		!data.profile ||
		typeof data.profile.kettlebells !== 'string' ||
		typeof data.profile.isConfirmed !== 'boolean' ||
		profileError(data.profile) ||
		!data.entries ||
		typeof data.entries !== 'object' ||
		(data.guidedDraft !== undefined &&
			data.guidedDraft !== null &&
			!isGuidedDraft(data.guidedDraft)) ||
		Array.isArray(data.entries)
	)
		throw new Error('This file is not a valid Ultra Coach v1 backup.');
	const entries: Record<string, Entry> = {};
	for (const [id, entry] of Object.entries(data.entries)) {
		const legacyEntry = entry as Entry & { isImportedNote?: boolean };
		const isNoteOnly = entry?.isNoteOnly ?? legacyEntry?.isImportedNote;
		if (
			!/^\d{4}-\d{2}-\d{2}-(run|strength[A-G]|rest|race|activity-\d+)$/.test(id) ||
			!entry ||
			!isDate(entry.date) ||
			!id.startsWith(entry.date) ||
			typeof entry.title !== 'string' ||
			!['run', 'strength', 'rest', 'race', 'other'].includes(entry.kind) ||
			!['done', 'skipped'].includes(entry.status) ||
			!isNumberInRange(entry.miles, 0, 10000) ||
			!isNumberInRange(entry.gain, 0, 2000000) ||
			!isNumberInRange(entry.minutes, 0, 1000000) ||
			(entry.averageHeartRate !== undefined &&
				(!isNumberInRange(entry.averageHeartRate, 30, 250) ||
					!Number.isInteger(entry.averageHeartRate))) ||
			(entry.heartRateReference !== undefined && !isHeartRateSettings(entry.heartRateReference)) ||
			(entry.importedActivity !== undefined && !isFitSource(entry.importedActivity)) ||
			(isNoteOnly !== undefined && typeof isNoteOnly !== 'boolean') ||
			(entry.activityMode !== undefined && !['run', 'walk', 'ruck'].includes(entry.activityMode)) ||
			(entry.activityMode !== undefined && entry.kind !== 'run' && entry.kind !== 'race') ||
			(entry.packWeightLb !== undefined &&
				(!isNumberInRange(entry.packWeightLb, 0, 300) || entry.activityMode !== 'ruck')) ||
			(entry.activityMode === 'ruck' &&
				entry.status === 'done' &&
				!isNoteOnly &&
				!isNumberInRange(entry.packWeightLb, 0.1, 300)) ||
			(entry.surface !== undefined && !['outdoor', 'treadmill'].includes(entry.surface)) ||
			(entry.treadmillIncline !== undefined && !isNumberInRange(entry.treadmillIncline, 0, 30)) ||
			(entry.isGainEstimated !== undefined && typeof entry.isGainEstimated !== 'boolean') ||
			(entry.isGainEstimated === true &&
				(entry.surface !== 'treadmill' || entry.treadmillIncline === undefined)) ||
			typeof entry.notes !== 'string' ||
			(entry.guided !== undefined && (entry.kind !== 'strength' || !isGuidedSummary(entry.guided)))
		)
			throw new Error('A workout entry in this backup is invalid.');
		entries[id] = {
			date: entry.date,
			title: entry.title,
			kind: entry.kind,
			status: entry.status,
			miles: entry.miles,
			gain: entry.gain,
			minutes: entry.minutes,

			...(entry.averageHeartRate !== undefined ? { averageHeartRate: entry.averageHeartRate } : {}),
			...(entry.heartRateReference ? { heartRateReference: { ...entry.heartRateReference } } : {}),
			notes: entry.notes,
			...(entry.importedActivity ? { importedActivity: { ...entry.importedActivity } } : {}),
			...(entry.activityMode ? { activityMode: entry.activityMode } : {}),
			...(entry.packWeightLb !== undefined ? { packWeightLb: entry.packWeightLb } : {}),
			...(entry.guided ? { guided: entry.guided } : {}),
			...(entry.surface ? { surface: entry.surface } : {}),
			...(entry.treadmillIncline !== undefined ? { treadmillIncline: entry.treadmillIncline } : {}),
			...(entry.isGainEstimated !== undefined ? { isGainEstimated: entry.isGainEstimated } : {}),
			...(isNoteOnly ? { isNoteOnly: true } : {})
		};
	}
	migrateLegacyActivities(entries, data.activities);
	return {
		version: 1,
		profile: { ...data.profile },
		...(data.raceId ? { raceId: data.raceId } : {}),
		...(data.otherRaces ? { otherRaces: data.otherRaces } : {}),
		entries,
		...(data.routines ? { routines: data.routines } : {}),
		...(data.addedWorkouts !== undefined ? { addedWorkouts: data.addedWorkouts } : {}),
		...(data.trainingLoadGoals !== undefined
			? { trainingLoadGoals: { ...data.trainingLoadGoals } }
			: {}),
		...(data.heartRateSettings !== undefined
			? { heartRateSettings: { ...data.heartRateSettings } }
			: {}),
		...(data.strengthSettings !== undefined ? { strengthSettings: data.strengthSettings } : {}),
		...(data.guidedDraft !== undefined ? { guidedDraft: data.guidedDraft } : {})
	};
};

const isLegacyActivity = (value: unknown): value is LegacyActivity => {
	if (!value || typeof value !== 'object') return false;
	const activity = value as LegacyActivity;
	return (
		typeof activity.id === 'string' &&
		activity.id.length > 0 &&
		isDate(activity.date) &&
		typeof activity.title === 'string' &&
		['run', 'hike', 'strength', 'other'].includes(activity.kind) &&
		isNumberInRange(activity.miles, 0, 1000) &&
		isNumberInRange(activity.gain, 0, 200000) &&
		isNumberInRange(activity.minutes, 0, 50000)
	);
};

const migrateLegacyActivities = (entries: Record<string, Entry>, value: unknown) => {
	if (value === undefined) return;
	if (!Array.isArray(value) || !value.every(isLegacyActivity))
		throw new Error('Cached activity records are invalid.');
	const unique = new Map(value.map((activity) => [activity.id, activity]));
	const groups = new Map<string, LegacyActivity[]>();
	for (const activity of unique.values()) {
		const kind = activity.kind === 'hike' ? 'run' : activity.kind;
		const key = `${activity.date}-${kind}`;
		groups.set(key, [...(groups.get(key) ?? []), activity]);
	}
	for (const activities of groups.values()) {
		const first = activities[0];
		const kind = first.kind === 'hike' ? 'run' : first.kind;
		const existing = Object.entries(entries).filter(
			([, entry]) =>
				entry.date === first.date &&
				(kind === 'run' ? entry.kind === 'run' || entry.kind === 'race' : entry.kind === kind)
		);
		const previous = existing[0]?.[1];
		const id =
			existing[0]?.[0] ??
			`${first.date}-${kind === 'strength' ? 'strengthA' : kind === 'other' ? 'activity-0' : 'run'}`;
		const notes = [...new Set(existing.map(([, entry]) => entry.notes).filter(Boolean))].join(
			'\n\n'
		);
		for (const [key] of existing) delete entries[key];
		entries[id] = {
			date: first.date,
			title: previous?.title ?? activities.map((activity) => activity.title).join(' / '),
			kind: previous?.kind ?? kind,
			status: 'done',
			miles: Math.round(activities.reduce((sum, activity) => sum + activity.miles, 0) * 100) / 100,
			gain: activities.reduce((sum, activity) => sum + activity.gain, 0),
			minutes: activities.reduce((sum, activity) => sum + activity.minutes, 0),

			notes
		};
	}
};

export const recordedTotals = (entries: Entry[]) => {
	const recorded = entries.filter(
		(entry) =>
			entry.status === 'done' &&
			!entry.isNoteOnly &&
			(entry.kind === 'run' || entry.kind === 'race')
	);
	return {
		miles: recorded.reduce((sum, entry) => sum + entry.miles, 0),
		gain: recorded.reduce((sum, entry) => sum + entry.gain, 0)
	};
};
