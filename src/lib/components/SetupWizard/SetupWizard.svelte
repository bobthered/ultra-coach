<script lang="ts">
	import { untrack } from 'svelte';
	import {
		A,
		Button,
		Div,
		Form,
		H1,
		Input,
		Label,
		P,
		Progress,
		Section,
		Span,
		Strong
	} from 'sveltewind/components';
	import { ArrowRight, ChevronLeft, Flag } from 'sveltewind/icons';
	import { resolve } from '$app/paths';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import {
		addDays,
		daysBetween,
		profileError,
		suggestTraining,
		type TrainingData,
		type RacePlan,
		type Profile
	} from '#lib/training/training.js';
	import { newRaceProfile, finishSetup } from '#lib/training/races.js';
	import { isHeartRateSettings } from '#lib/training/training-load.js';
	let {
		data,
		today,
		template,
		isNew,
		onFinish
	}: {
		data: TrainingData;
		today: string;
		template?: RacePlan;
		isNew: boolean;
		onFinish: (next: TrainingData) => void;
	} = $props();
	const initial = untrack(
		() => template?.profile ?? (isNew ? newRaceProfile(today) : data.profile)
	);
	const isFresh = !initial.isConfirmed && !untrack(() => template);
	const answers = $state<
		Partial<Pick<Profile, 'raceMiles' | 'raceGain' | 'weeklyMiles' | 'weeklyGain' | 'longestRun'>>
	>({});
	let profile = $state<Profile>({
		...initial,
		raceDate: isFresh ? '' : initial.raceDate,
		raceName: initial.isConfirmed ? initial.raceName : '',
		kettlebells: initial.kettlebells === 'Add your available weights' ? '' : initial.kettlebells,
		plannedRunHrr: initial.plannedRunHrr ?? 55,
		plannedStrengthHrr: initial.plannedStrengthHrr ?? 40
	});
	let resting = $state<number | undefined>(untrack(() => data.heartRateSettings?.restingHeartRate));
	let maximum = $state<number | undefined>(untrack(() => data.heartRateSettings?.maxHeartRate));
	let index = $state(0);
	let error = $state('');
	let isStartEdited = $state(false);
	const suggestion = $derived(suggestTraining(profile));
	const questions = $derived([
		'raceName',
		'raceMiles',
		'raceDate',
		'raceGain',
		'startDate',
		'goalFocus',
		'weeklyMiles',
		'weeklyGain',
		'longestRun',
		'trailPace',
		'peakRunHours',
		'runDays',
		'strengthDays',
		'weekdayRunMode',
		...(profile.weekdayRunMode === 'treadmill' ? ['treadmillMaxIncline' as const] : []),
		'kettlebells',
		'resting',
		'maximum',
		'growthPercent',
		'targetMode',
		...(profile.targetMode === 'manual' ? ['peakMiles' as const, 'peakGain' as const] : []),
		'plannedRunHrr',
		'plannedStrengthHrr',
		'review'
	] as const);
	const key = $derived(questions[index]);
	const isBlankField = (field: string): field is keyof typeof answers =>
		['raceMiles', 'raceGain', 'weeklyMiles', 'weeklyGain', 'longestRun'].includes(field);
	const numeric = {
		raceMiles: ['Race distance · miles', 3, 200, 0.1],
		raceGain: ['Race elevation gain · ft', 0, 100000, 1],
		weeklyMiles: ['Current weekly miles', 5, 100, 0.1],
		weeklyGain: ['Current weekly gain · ft', 0, 30000, 1],
		longestRun: ['Longest recent run · miles', 1, 40, 0.1],
		trailPace: ['Typical trail pace · min/mi', 5, 40, 0.5],
		peakRunHours: ['Hours available in a peak week', 1, 60, 0.5],
		runDays: ['Running days per week', 4, 7, 1],
		strengthDays: ['Strength workouts per week', 0, 7, 1],
		treadmillMaxIncline: ['Maximum treadmill incline · %', 0, 30, 0.5],
		growthPercent: ['Weekly build progression · %', 0, 8, 0.5],
		peakMiles: ['Peak weekly miles', 5, 100, 0.1],
		peakGain: ['Peak weekly gain · ft', 0, 50000, 1],
		plannedRunHrr: ['Planned run intensity · % HR reserve', 10, 90, 1],
		plannedStrengthHrr: ['Planned strength intensity · % HR reserve', 10, 90, 1]
	} as const;
	const runSuggestion = $derived(profile.raceMiles >= 50 ? 5 : 4);
	const help = $derived<Partial<Record<typeof key, string>>>({
		raceName: 'Start with the event you are training for.',
		raceMiles: 'Use the full course distance, including hiking sections.',
		raceGain: 'Enter total ascent across the course. Use zero for a flat race.',
		raceDate: 'Choose the event date. You can also enter a past race.',
		startDate: 'Choose a start 6–52 weeks before race day.',
		weeklyMiles:
			'Use your recent average, including easy weeks. Include running and hiking on the treadmill.',
		weeklyGain: 'Include climbing from outdoor and treadmill sessions.',
		longestRun: 'Use the distance of a recent run, up to your weekly mileage.',
		peakRunHours: 'Include running and hiking time. Strength training is separate.',
		runDays:
			'Suggested starting point for ' +
			profile.raceMiles +
			' miles: ' +
			runSuggestion +
			' days. Choose a schedule you can sustain.',
		strengthDays:
			'The plan suggests two main strength days. Extra days are lighter support sessions.',
		growthPercent:
			'The planner limits the build to 8% per week. Use a lower value for a gentler progression.',
		resting:
			'Use your measured resting heart rate. Leave both heart rates blank to skip HR tracking.',
		maximum: 'Use your measured maximum. Both readings are needed for HR load.',
		plannedRunHrr: 'Used to estimate planned training load. The default is 55%.',
		plannedStrengthHrr: 'Used to estimate planned training load. The default is 40%.'
	});
	const targetText = $derived(
		suggestion
			? 'Suggested peak · ' +
					suggestion.peakMiles +
					' mi and ' +
					suggestion.peakGain.toLocaleString() +
					' ft per week · ' +
					suggestion.peakRunHours +
					' hours'
			: ''
	);
	const change = (next: number) => {
		error = '';
		index = next;
	};
	const next = () => {
		error = '';
		if (isFresh && isBlankField(key)) {
			const answer = answers[key];
			if (answer === undefined) return;
			profile[key] = answer;
		}
		if (key === 'raceDate' && !isStartEdited && profile.raceDate !== initial.raceDate) {
			const length = Math.max(42, Math.min(365, daysBetween(initial.startDate, initial.raceDate)));
			const gap = daysBetween(today, profile.raceDate);
			profile.startDate =
				!template && gap >= 42 && gap <= 365 ? today : addDays(profile.raceDate, -length);
		}
		const span = profile.raceDate ? daysBetween(profile.startDate, profile.raceDate) : 0;
		if (key === 'startDate' && (span < 42 || span > 365)) {
			error = 'Choose a start date 42–365 days before the race.';
			return;
		}
		if (key === 'longestRun' && profile.longestRun > profile.weeklyMiles) {
			error = 'Your longest run must fit within your weekly mileage.';
			return;
		}
		if (key === 'peakRunHours' && (profile.peakRunHours * 60) / profile.trailPace < 5) {
			error = 'Allow enough time for at least five miles at your trail pace.';
			return;
		}
		const hr = { restingHeartRate: resting, maxHeartRate: maximum };
		if (
			(key === 'maximum' || key === 'review') &&
			(resting !== undefined || maximum !== undefined) &&
			!isHeartRateSettings(hr)
		) {
			error = 'Enter both readings with maximum above resting, or leave both blank.';
			return;
		}
		if (key !== 'review') {
			change(index + 1);
			return;
		}
		error = profileError(profile);
		if (error) return;
		onFinish(
			finishSetup(
				data,
				{ ...profile, raceName: profile.raceName.trim() },
				isHeartRateSettings(hr) ? hr : undefined,
				isNew ? crypto.randomUUID() : undefined,
				template
			)
		);
	};
</script>

<Section class="mx-auto max-w-xl">
	<Div class="overflow-hidden rounded-[26px] bg-white shadow-sm dark:bg-gray-900">
		<Div class="space-y-3 bg-gray-950 bg-[url(/contours.svg)] bg-cover p-5 text-white sm:p-7">
			<Div class="flex items-center justify-between gap-2 text-sm font-semibold">
				<Span class="inline-flex items-center gap-2 text-yellow-400">
					<Flag size={16} />{template ? 'Duplicate race' : isNew ? 'New race' : 'Guided setup'}
				</Span><Span>{index + 1} / {questions.length}</Span>
			</Div>
			<Progress
				class="h-1.5"
				value={index + 1}
				max={questions.length}
				aria-label="Setup progress"
			/>
			<H1 class="font-display text-3xl wrap-anywhere uppercase" aria-live="polite">
				{index === 0 ? 'Your next finish line' : profile.raceName}
			</H1>
			{#if index > 3}<P class="text-sm">
					{profile.raceMiles} mi · {profile.raceGain.toLocaleString()} ft · {profile.raceDate}
				</P>{/if}
		</Div>
		<Form
			class="space-y-5 p-5 sm:p-7"
			onsubmit={(event) => {
				event.preventDefault();
				next();
			}}
		>
			{#key key}
				<Div class="min-h-40 space-y-3">
					{#if key === 'raceName'}<Label>
							Race name<Input
								required
								pattern=".*\S.*"
								maxlength={100}
								bind:value={profile.raceName}
								placeholder="Name your race"
							/>
						</Label>
					{:else if key === 'raceDate'}<Label>
							Race date<Input required type="date" bind:value={profile.raceDate} />
						</Label>
					{:else if key === 'startDate'}<Label>
							Training start date<Input
								required
								type="date"
								min={addDays(profile.raceDate, -365)}
								max={addDays(profile.raceDate, -42)}
								bind:value={profile.startDate}
								onchange={() => (isStartEdited = true)}
							/>
						</Label>
					{:else if key === 'goalFocus'}<ChoiceTabs
							label="What is your goal?"
							bind:value={profile.goalFocus}
							options={[
								{ value: 'finish', title: 'Finish' },
								{ value: 'strong', title: 'Finish strong' }
							]}
						/>
					{:else if key === 'weekdayRunMode'}<ChoiceTabs
							label="Where will you run on weekdays?"
							bind:value={profile.weekdayRunMode}
							options={[
								{ value: 'outdoor', title: 'Outdoors' },
								{ value: 'treadmill', title: 'Treadmill' }
							]}
						/>
					{:else if key === 'targetMode'}<ChoiceTabs
							label="How should we set your peak?"
							bind:value={profile.targetMode}
							options={[
								{ value: 'suggested', title: 'Suggested' },
								{ value: 'manual', title: 'Manual' }
							]}
						/>
						{#if suggestion}<P>{targetText}</P><P class="text-sm">
								Based on the race, current training, build time and available hours.
							</P>{/if}
					{:else if key === 'kettlebells'}<Label>
							Available kettlebells<Input
								maxlength={200}
								placeholder="e.g. 25 lb and 35 lb"
								bind:value={profile.kettlebells}
							/>
						</Label>
					{:else if key === 'resting'}<NumberInput
							label="Resting heart rate · bpm"
							min="25"
							max="150"
							bind:value={resting}
						/>
					{:else if key === 'maximum'}<NumberInput
							label="Maximum heart rate · bpm"
							min="80"
							max="250"
							bind:value={maximum}
						/>
					{:else if key === 'review'}
						<Strong class="text-xl">Review your plan</Strong>
						<P>
							Start {profile.startDate} · {profile.runDays} running days · {profile.strengthDays} strength
							sessions per week
						</P>
						<P>Baseline · {profile.weeklyMiles} mi and {profile.weeklyGain} ft per week</P>
						<P>
							{profile.targetMode === 'suggested'
								? targetText
								: 'Manual peak · ' + profile.peakMiles + ' mi and ' + profile.peakGain + ' ft'}
						</P>
						{#if suggestion && profile.targetMode === 'suggested' && suggestion.mileageGap > 0}<P
								class="text-sm"
							>
								Your build is {suggestion.mileageGap} mi below the reference peak given your current baseline
								and time budget.
							</P>{/if}
						<P class="text-sm">
							{resting ? resting + ' resting / ' + maximum + ' max bpm' : 'HR tracking off'} · Heart rates
							and journal entries are shared across races.
						</P>
					{:else}
						{@const field = numeric[key]}
						<NumberInput
							label={field[0]}
							required
							min={field[1]}
							max={field[2]}
							step={field[3] === 1 ? 1 : 'any'}
							inputmode={field[3] === 1 ? 'numeric' : 'decimal'}
							increment={field[3]}
							bind:value={
								() => (isFresh && isBlankField(key) ? answers[key] : profile[key]),
								(value) => {
									if (isFresh && isBlankField(key)) answers[key] = value;
									else if (value !== undefined) profile[key] = value;
								}
							}
						/>
					{/if}
					{#if help[key]}<P class="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
							{help[key]}
						</P>{/if}
				</Div>
			{/key}
			{#if error}<P role="alert" class="text-sm text-red-700 dark:text-red-300">{error}</P>{/if}
			<Div class="flex gap-3">
				{#if index}<Button
						type="button"
						class="inline-flex items-center gap-1 rounded-full bg-gray-100 px-4 dark:bg-gray-800"
						onclick={() => change(index - 1)}
					>
						<ChevronLeft size={16} />Back
					</Button>{/if}
				<Button
					type="submit"
					class="flex flex-1 items-center justify-center gap-2 rounded-full bg-yellow-400 px-4 font-bold text-gray-950"
				>
					{key === 'review' ? 'Save plan' : 'Next'}<ArrowRight size={18} />
				</Button>
			</Div>
		</Form>
	</Div>
	<A
		href={resolve(isFresh && !isNew ? '/' : '/settings/races')}
		class="mt-3 flex min-h-12 items-center justify-center text-sm underline"
	>
		Cancel without saving
	</A>
</Section>
