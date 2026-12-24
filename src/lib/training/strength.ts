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
	},
	{
		id: 'C',
		name: 'Upper body & trunk',
		subtitle: 'Monday · light support · 8–15 min',
		exercises: [
			{
				name: 'Light kettlebell floor press',
				dose: '6–8 / side',
				cue: 'Press from the floor with a comfortable shoulder position. Use a light bell and stop well before fatigue.'
			},
			{
				name: 'Supported kettlebell row',
				dose: '6–8 / side',
				cue: 'Support one hand on a stable surface. Keep the trunk still and the effort easy.'
			},
			{
				name: 'Dead bug',
				dose: '5–6 / side',
				cue: 'Unweighted, slow opposite arm/leg reaches. Keep a comfortable, steady lower-back position.'
			}
		]
	},
	{
		id: 'D',
		name: 'Ankles & stability',
		subtitle: 'Wednesday · light support · 8–12 min',
		exercises: [
			{
				name: 'Supported calf raise',
				dose: '6–8 / side',
				cue: 'Use bodyweight or a very light bell. Smooth up and down; skip if calves are sore from running.'
			},
			{
				name: 'Wall-supported toe raise',
				dose: '10–12 reps',
				cue: 'Lean against a wall with heels grounded and lift the forefoot. Keep the range comfortable.'
			},
			{
				name: 'Light suitcase hold',
				dose: '15–20 sec / side',
				cue: 'Stand tall with a light bell. Breathe normally; stop before your posture changes.'
			}
		]
	},
	{
		id: 'E',
		name: 'Posture & carries',
		subtitle: 'Friday · light support · 8–15 min',
		exercises: [
			{
				name: 'Supported kettlebell row',
				dose: '6–8 / side',
				cue: 'Choose a light bell; no grinding reps. Brace gently and avoid rotating the trunk.'
			},
			{
				name: 'Light front-rack hold',
				dose: '15–20 sec / side',
				cue: 'Hold a light bell in the rack. Keep the ribs and pelvis comfortably aligned.'
			},
			{
				name: 'Short side plank',
				dose: '10–20 sec / side',
				cue: 'Use bent knees if needed. End the hold while your position is still steady.'
			}
		]
	},
	{
		id: 'F',
		name: 'Long-run day support',
		subtitle: 'Saturday · brief practice · 5–10 min',
		exercises: [
			{
				name: 'Easy glute bridge',
				dose: '6–8 reps',
				cue: 'Bodyweight only. Move comfortably and stop well before a burn develops.'
			},
			{
				name: 'Dead bug',
				dose: '4–5 / side',
				cue: 'Slow and unweighted. This should leave you feeling fresh, not worked.'
			},
			{
				name: 'Light farmer carry',
				dose: '15–20 sec',
				cue: 'Use light bells on level ground. Omit after a tiring long run or if balance is compromised.'
			}
		]
	},
	{
		id: 'G',
		name: 'Hip & trunk practice',
		subtitle: 'Sunday · light support · 5–10 min',
		exercises: [
			{
				name: 'Side-lying hip raise',
				dose: '6–8 / side',
				cue: 'Bodyweight hip abduction, small controlled range. Avoid rolling the pelvis.'
			},
			{
				name: 'Light suitcase hold',
				dose: '15–20 sec / side',
				cue: 'Stand with a light bell and level shoulders. Skip when the weekend has left you fatigued.'
			},
			{
				name: 'Bird dog',
				dose: '4–5 / side',
				cue: 'Slow opposite arm/leg reaches from hands and knees. Keep the trunk quiet.'
			}
		]
	}
] as const;

export type ExerciseTargets = Record<string, number>;

export const exerciseFormat = (dose: string) => {
	const values = dose.match(/\d+/g)?.map(Number) ?? [1];
	return {
		mode: dose.includes('sec') ? ('time' as const) : ('reps' as const),
		target: values[0],
		maximum: values[1] ?? values[0],
		isPerSide: dose.includes('/ side')
	};
};

export const exerciseDose = (
	exercise: { name: string; dose: string },
	targets?: ExerciseTargets
) => {
	const target = targets?.[exercise.name];
	if (target === undefined) return exercise.dose;
	const { mode, isPerSide } = exerciseFormat(exercise.dose);
	const unit = mode === 'time' ? 'sec' : target === 1 ? 'rep' : 'reps';
	return `${target} ${unit}${isPerSide ? ' / side' : ''}`;
};

export const targetLimit = (mode: 'time' | 'reps') => (mode === 'time' ? 600 : 1000);

export const isExerciseTargets = (value: unknown, workoutId: string): value is ExerciseTargets => {
	const workout = strengthWorkouts.find((item) => item.id === workoutId);
	if (!workout || !value || typeof value !== 'object' || Array.isArray(value)) return false;
	return Object.entries(value).every(([name, target]) => {
		const exercise = workout.exercises.find((item) => item.name === name);
		return (
			exercise !== undefined &&
			Number.isInteger(target) &&
			target >= 1 &&
			target <= targetLimit(exerciseFormat(exercise.dose).mode)
		);
	});
};
