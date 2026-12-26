import {
	addDays,
	daysBetween,
	mondayOf,
	resolvePlanProfile,
	defaultProfile,
	type TrainingData,
	type RacePlan,
	type Profile
} from './training.ts';
import type { HeartRateSettings } from './training-load.ts';

export const currentRace = (data: TrainingData): RacePlan => ({
	id: data.raceId ?? 'original',
	profile: data.profile,
	trainingLoadGoals: data.trainingLoadGoals,
	strengthSettings: data.strengthSettings,
	overrides: data.routines?.filter((r) => r.id.startsWith('routine-plan-'))
});
export const raceList = (data: TrainingData) =>
	[currentRace(data), ...(data.otherRaces ?? [])].sort((a, b) =>
		a.profile.raceDate.localeCompare(b.profile.raceDate)
	);
export const intersects = (a: Profile, b: Profile) =>
	a.startDate <= b.raceDate && b.startDate <= a.raceDate;
const activate = (data: TrainingData, selected: RacePlan): TrainingData => ({
	...data,
	raceId: selected.id,
	profile: selected.profile,
	trainingLoadGoals: selected.trainingLoadGoals,
	strengthSettings: selected.strengthSettings,
	routines: [
		...(data.routines ?? []).filter((r) => !r.id.startsWith('routine-plan-')),
		...(selected.overrides ?? [])
	],
	otherRaces: raceList(data).filter(
		(r) => r.id !== selected.id && (r.profile.isConfirmed || Object.keys(data.entries).length > 0)
	)
});
export const selectRace = (data: TrainingData, id: string) => {
	const selected = data.otherRaces?.find((r) => r.id === id);
	return selected ? activate(data, selected) : data;
};
export const newRaceProfile = (today: string): Profile => ({
	...defaultProfile(today),
	raceName: '',
	raceDate: addDays(today, 140)
});
export const finishSetup = (
	data: TrainingData,
	profile: Profile,
	heartRateSettings: HeartRateSettings | undefined,
	newId?: string,
	template?: RacePlan
): TrainingData => {
	const next = { ...data, heartRateSettings };
	const confirmed = { ...resolvePlanProfile(profile), isConfirmed: true };
	if (!newId) return { ...next, profile: confirmed };
	const offset = template
		? daysBetween(mondayOf(template.profile.startDate), mondayOf(profile.startDate))
		: 0;
	const goals = template?.trainingLoadGoals
		? Object.fromEntries(
				Object.entries(template.trainingLoadGoals)
					.map(([date, load]) => [addDays(date, offset), load] as const)
					.filter(([date]) => date >= mondayOf(profile.startDate) && date <= profile.raceDate)
			)
		: undefined;
	return activate(next, {
		id: newId,
		profile: confirmed,
		trainingLoadGoals: goals,
		strengthSettings: template?.strengthSettings,
		overrides: template?.overrides
	});
};
