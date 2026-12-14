<script lang="ts">
	import {
		Button,
		Details,
		Div,
		Fieldset,
		Form,
		H1,
		Input,
		Label,
		Legend,
		Option,
		P,
		Section,
		Strong,
		Summary
	} from 'sveltewind/components';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import PlanRecommendation from '#lib/components/PlanRecommendation/PlanRecommendation.svelte';
	import { suggestTraining, type Profile } from '#lib/training/training.js';
	let {
		profile = $bindable(),
		error,
		onSave
	}: { profile: Profile; error: string; onSave: (event: SubmitEvent) => void } = $props();
	const suggestion = $derived(suggestTraining(profile));
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<Section id="plan-settings" class="settings-panel mb-10 min-w-0" aria-labelledby="settings-title">
	<H1 id="settings-title" class="text-[24px]">Race & training baseline</H1>
	<P class="mt-2 mb-6 text-[15px] text-gray-600 dark:text-gray-400">
		{profile.isConfirmed
			? 'Update your race, current training and plan targets.'
			: 'Replace the sample values with your race date and current training before following this plan.'}
	</P>
	<Form onsubmit={onSave} class="profile-form space-y-5">
		<Fieldset
			class="min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
		>
			<Legend class="px-2 text-[18px] font-medium">Race goal</Legend>
			<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
				Choose the event and the dates for your build.
			</P>
			<Div class="grid min-w-0 gap-5 min-[640px]:grid-cols-2">
				<Label class="col-span-full">
					Goal / race name<Input
						type="text"
						maxlength={100}
						bind:value={profile.raceName}
						required
					/>
				</Label>
				<Div>
					<NumberInput
						label="Race distance · mi"
						type="number"
						min="3"
						max="200"
						step="0.1"
						bind:value={profile.raceMiles}
						required
					/>
				</Div>
				<Div>
					<NumberInput
						label="Race elevation gain · ft"
						type="number"
						min="0"
						max="100000"
						step="1"
						bind:value={profile.raceGain}
						required
					/>
				</Div><Label>
					Plan start<Input type="date" bind:value={profile.startDate} required />
				</Label><Label>
					Race date<Input type="date" bind:value={profile.raceDate} required />
				</Label>
			</Div>
		</Fieldset>
		<Fieldset
			class="min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
		>
			<Legend class="px-2 text-[18px] font-medium">Current training</Legend>
			<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
				Use your consistent average from the last 4-6 weeks.
			</P>
			<Div class="grid min-w-0 gap-5 min-[640px]:grid-cols-2 min-[1000px]:grid-cols-3">
				<Div>
					<NumberInput
						label="Current weekly miles"
						type="number"
						min="5"
						max="100"
						step="1"
						bind:value={profile.weeklyMiles}
						required
					/>
				</Div><Div>
					<NumberInput
						label="Current weekly gain · ft"
						type="number"
						min="0"
						max="30000"
						step="50"
						bind:value={profile.weeklyGain}
						required
					/>
				</Div><Div>
					<NumberInput
						label="Recent longest run · mi"
						type="number"
						min="1"
						max="40"
						bind:value={profile.longestRun}
						required
					/>
				</Div>
			</Div>
		</Fieldset>
		<Fieldset
			class="min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
		>
			<Legend class="px-2 text-[18px] font-medium">Weekly routine</Legend>
			<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
				Set the days, time, and equipment you have available.
			</P>
			<Div class="grid min-w-0 gap-5 min-[640px]:grid-cols-2">
				<Label>
					Running days / week<Select bind:value={profile.runDays}>
						<Option value={4}>4 · Tue, Thu, Sat, Sun</Option><Option value={5}>
							5 · Tue–Thu, Sat, Sun
						</Option><Option value={6}>6 · Tue–Sun</Option><Option value={7}>7 · every day</Option>
					</Select>
				</Label>
				<Label>
					Strength days / week<Select bind:value={profile.strengthDays}>
						{#each [0, 1, 2, 3, 4, 5, 6, 7] as count (count)}<Option value={count}>
								{count}{count > 2
									? ` · 2 main + ${count - 2} light support`
									: count === 2
										? ' · recommended main sessions'
										: ''}
							</Option>{/each}
					</Select>
				</Label><Div>
					<NumberInput
						label="Peak run / hike hours available"
						type="number"
						min="1"
						max="60"
						step="0.5"
						bind:value={profile.peakRunHours}
						required
					/>
				</Div>
				<Div>
					<NumberInput
						label="Typical trail pace · min/mi"
						type="number"
						min="5"
						max="40"
						step="0.5"
						bind:value={profile.trailPace}
						required
					/>
				</Div><Label class="col-span-full">
					Available kettlebells<Input
						type="text"
						maxlength={120}
						bind:value={profile.kettlebells}
						placeholder="e.g. 12 kg, 16 kg, 24 kg"
					/>
				</Label>
			</Div><P class="mt-4 text-[13px] text-gray-600 dark:text-gray-400">
				Strength days above two are light support sessions. Taper weeks reduce training.
			</P>
		</Fieldset>
		<Fieldset
			class="min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
		>
			<Legend class="px-2 text-[18px] font-medium">Terrain & treadmill</Legend>
			<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
				Choose your weekday surface and actual treadmill incline limit.
			</P>
			<Div class="grid min-w-0 gap-5 min-[640px]:grid-cols-2">
				<Label>
					Weekday running surface
					<Select bind:value={profile.weekdayRunMode}>
						<Option value="treadmill">Treadmill · Monday–Friday</Option>
						<Option value="outdoor">Outdoors</Option>
					</Select>
				</Label>
				<Div>
					<NumberInput
						label="Treadmill maximum incline · %"
						type="number"
						min="0"
						max="30"
						step="0.5"
						bind:value={profile.treadmillMaxIncline}
						required
					/>
				</Div>
			</Div><Details class="mt-4 text-[14px] text-gray-600 dark:text-gray-400">
				<Summary class="min-h-12 cursor-pointer py-3">Treadmill planning details</Summary><P
					class="col-span-full text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
				>
					Enter your machine’s actual limit; 12% is only an editable starting value. This setting
					changes weekday run instructions, not the mileage budget. Weekends retain outdoor terrain
					goals. Change back to outdoors when the winter routine ends.
				</P>
			</Details>
		</Fieldset>
		<Fieldset
			class="min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
		>
			<Legend class="px-2 text-[18px] font-medium">Plan targets</Legend>
			<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
				Use suggested targets or enter your own peak mileage and climbing.
			</P>
			<Div class="grid min-w-0 gap-5 min-[640px]:grid-cols-2">
				<Label>
					Goal focus<Select bind:value={profile.goalFocus}>
						<Option value="finish">Finish-focused build</Option><Option value="strong">
							Stronger performance build
						</Option>
					</Select>
				</Label>
				<Label>
					Plan targets<Select bind:value={profile.targetMode}>
						<Option value="suggested">Suggest targets for me</Option><Option value="manual">
							Set my own peak targets
						</Option>
					</Select>
				</Label><Div>
					<NumberInput
						label="Build progression · %"
						type="number"
						min="0"
						max="8"
						step="0.5"
						bind:value={profile.growthPercent}
						required
					/>
				</Div>{#if profile.targetMode === 'manual'}<Div>
						<NumberInput
							label="Desired peak · mi/week"
							type="number"
							min="5"
							max="100"
							bind:value={profile.peakMiles}
							required
						/>
					</Div>
					<Div>
						<NumberInput
							label="Peak weekly gain · ft"
							type="number"
							min="0"
							max="50000"
							step="50"
							bind:value={profile.peakGain}
							required
						/>
					</Div>{/if}
			</Div>{#if suggestion && profile.targetMode === 'suggested'}<Div
					aria-label="Suggested plan summary"
					class="mt-5 grid gap-3 rounded-xl bg-yellow-50 p-4 min-[480px]:grid-cols-2 dark:bg-yellow-950"
				>
					<P class="text-[14px]">
						Suggested peak distance<Strong class="mt-1 block text-[22px]">
							{number(suggestion.peakMiles)} mi/week
						</Strong>
					</P>
					<P class="text-[14px]">
						Suggested peak climbing<Strong class="mt-1 block text-[22px]">
							{number(suggestion.peakGain)} ft/week
						</Strong>
					</P>
					{#if suggestion.mileageGap > 0 || suggestion.gainGap > 0}<P
							class="col-span-full text-[13px] text-yellow-950 dark:text-yellow-100"
						>
							Your buildable peak is below the goal references. Review the target details before
							saving.
						</P>{/if}
				</Div>{/if}
			<Details class="mt-4 text-[14px] text-gray-600 dark:text-gray-400">
				<Summary class="min-h-12 cursor-pointer py-3">Training-load assumptions</Summary><P
					class="mb-4"
				>
					Estimated TRIMP uses scheduled running time at your trail pace, circuit rounds/rest, and
					expected whole-session HR reserve. These are planning assumptions, not measured HR.
					Recovery/support sessions use 10 percentage points less; uphill sessions use 10 more.
					Circuit reps assume 4 seconds each.
				</P><Div class="grid gap-5 min-[640px]:grid-cols-2">
					<NumberInput
						label="Planned run intensity - % HR reserve"
						min="10"
						max="90"
						step="1"
						value={profile.plannedRunHrr ?? 55}
						onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
							if (event.currentTarget.validity.valid && event.currentTarget.value !== '')
								profile.plannedRunHrr = event.currentTarget.valueAsNumber;
						}}
					/><NumberInput
						label="Planned strength intensity - % HR reserve"
						min="10"
						max="90"
						step="1"
						value={profile.plannedStrengthHrr ?? 40}
						onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
							if (event.currentTarget.validity.valid && event.currentTarget.value !== '')
								profile.plannedStrengthHrr = event.currentTarget.valueAsNumber;
						}}
					/>
				</Div><P class="mt-3">
					Defaults are 55% for running and 40% for strength. Adjust using your expected average HR:
					(average - resting HR) / (maximum - resting HR) x 100. HR estimates do not replace the
					separate strength target.
				</P>
			</Details>
			<Details class="mt-4 text-[14px] text-gray-600 dark:text-gray-400">
				<Summary class="min-h-12 cursor-pointer py-3">
					How targets are calculated
				</Summary><PlanRecommendation {profile} /><P
					class="form-hint col-span-full text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
				>
					Peak is a ceiling, not a promise. Build progression is a configurable heuristic, not a
					scientifically validated safety threshold. Every fourth week backs off. Elevation grows
					separately. Keep a week steady or lower the baseline if recovery is poor; the app never
					increases targets from your completion rate.
				</P>
			</Details>
		</Fieldset>
		{#if error}<P
				class="error col-span-full text-[13px] text-red-700 max-[720px]:text-[15px] dark:text-red-400"
				role="alert"
			>
				{error}
			</P>{/if}
		<Div class="col-span-full">
			<Button
				type="submit"
				class="button-primary inline-flex w-full items-center justify-center gap-2 rounded-xl border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] sm:w-auto dark:bg-yellow-400 [&:hover]:bg-yellow-300"
			>
				Save baseline & rebuild
			</Button>
		</Div>
	</Form>
</Section>
