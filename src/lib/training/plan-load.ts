import { applyPlanRoutine, emomSeconds, type Routine } from './routines.ts';
import { guideSteps } from './guided.ts';
import {
	configuredStrengthSession,
	workoutSettings,
	type StrengthSettings
} from './strength-settings.ts';
import type { Profile, Session, Week } from './training.ts';
import type { TrainingLoadGoals } from './training-load.ts';

export const plannedSessionLoad = (
	session: Session,
	profile: Profile,
	settings?: StrengthSettings
) => {
	if (session.kind === 'rest') return { plannedMinutes: 0, plannedLoad: 0, plannedHrr: 0 };
	let minutes = session.miles * profile.trailPace;
	let reserve = (profile.plannedRunHrr ?? 55) / 100;
	if (/recovery|shakeout/i.test(session.title)) reserve -= 0.1;
	else if (/uphill/i.test(session.title)) reserve += 0.1;
	if (session.kind === 'strength') {
		const config = session.routine
			? {
					restSetSeconds: session.routine.restSeconds,
					restExerciseSeconds: session.routine.exerciseRestSeconds,
					targets: undefined
				}
			: session.workout
				? workoutSettings(settings, session.workout)
				: null;
		const steps = guideSteps(session, 'circuit', config?.targets);
		const work = steps.reduce((sum, step) => sum + step.target * (step.mode === 'time' ? 1 : 4), 0);
		const rest = steps.slice(0, -1).reduce((sum, step, index) => {
			const next = steps[index + 1];
			if (step.groupRest !== undefined) return sum + step.groupRest;
			if (session.routine && step.side !== 'left' && next.set === step.set)
				return sum + session.routine.exerciseRestSeconds;
			return (
				sum +
				(next.set !== step.set
					? (config?.restSetSeconds ?? 90)
					: next.exercise !== step.exercise
						? (config?.restExerciseSeconds ?? 120)
						: Math.min(10, config?.restSetSeconds ?? 10))
			);
		}, 0);
		minutes =
			session.routine?.format === 'emom' ? emomSeconds(session.routine) / 60 : (work + rest) / 60;
		reserve =
			(profile.plannedStrengthHrr ?? 40) / 100 - (session.strengthStyle === 'support' ? 0.1 : 0);
	}
	reserve = Math.min(0.95, Math.max(0.1, reserve));
	return {
		plannedMinutes: Math.round(minutes * 10) / 10,
		plannedHrr: Math.round(reserve * 100),
		plannedLoad: Math.round(minutes * reserve * 0.64 * Math.exp(1.92 * reserve) * 10) / 10
	};
};

export const withPlanLoad = (
	weeks: Week[],
	profile: Profile,
	settings?: StrengthSettings,
	overrides: TrainingLoadGoals = {},
	routines: Routine[] = []
): Week[] =>
	weeks.map((week) => {
		const sessions = week.sessions.map((original) => {
			const session = applyPlanRoutine(configuredStrengthSession(original, settings), routines);
			return { ...session, ...plannedSessionLoad(session, profile, settings) };
		});
		return {
			...week,
			sessions,
			plannedLoad:
				overrides[week.start] ??
				Math.round(sessions.reduce((sum, session) => sum + session.plannedLoad, 0) * 10) / 10,
			loadGoalSource: overrides[week.start] === undefined ? 'plan' : 'override'
		};
	});
