<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Button,
		Div,
		H2,
		H3,
		Input,
		Label,
		Li,
		Ol,
		P,
		Progress,
		Span,
		Strong
	} from 'sveltewind/components';
	import { X, Pause, Play, RotateCcw } from 'sveltewind/icons';
	import ExerciseDemo from '#lib/components/ExerciseDemo/ExerciseDemo.svelte';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import WorkoutSetup from '#lib/components/WorkoutSetup/WorkoutSetup.svelte';
	import {
		completeGuideSet,
		beginGuide,
		guideElapsed,
		elapsedClock,
		guideRemaining,
		guideSteps,
		nextGuideSet,
		pauseGuideTimer,
		startGuideTimer,
		type GuidedDraft
	} from '#lib/training/guided.js';
	let {
		draft,
		storageIssue = '',
		isLogged = false,
		onChange,
		onClose,
		onReview
	}: {
		draft: GuidedDraft;
		storageIssue?: string;
		isLogged?: boolean;
		onChange: (value: GuidedDraft) => void;
		onClose: () => void;
		onReview: () => void;
	} = $props();
	let now = $state(Date.now());
	const steps = $derived(guideSteps(draft.session, draft.format ?? 'sets'));
	const step = $derived(steps[draft.step]);
	const remaining = $derived(Math.ceil(guideRemaining(draft, now) / 1000));
	const completed = $derived(draft.records.filter((record) => !record.isSkipped).length);
	const elapsed = $derived(guideElapsed(draft, now));
	const isCounter = $derived(draft.phase === 'work' && step?.mode === 'reps');
	const clock = (seconds: number) =>
		`${Math.floor(seconds / 60)
			.toString()
			.padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
	onMount(() => {
		const timer = window.setInterval(() => {
			now = Date.now();
		}, 200);
		return () => window.clearInterval(timer);
	});
	const start = () => {
		now = Date.now();
		onChange(startGuideTimer(draft, now));
	};
	const pause = () => {
		now = Date.now();
		onChange(pauseGuideTimer(draft, now));
	};
	const finishSet = (isSkipped = false) => {
		now = Date.now();
		onChange(completeGuideSet(draft, now, isSkipped));
	};
</script>

<Div
	class="sticky top-0 z-10 mb-5 flex items-start justify-between gap-5 bg-white pb-3 dark:bg-gray-900"
>
	<Div>
		<Span class="mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
			Guided strength · {draft.session.sets ?? 2}
			{draft.format === 'circuit' ? 'circuit rounds' : 'sets per exercise'}
		</Span><H2 id="guide-title" class="text-[22px]">{draft.session.title}</H2>
		{#if draft.phase !== 'setup'}<P class="mt-3 text-[14px] text-gray-600 dark:text-gray-400">
				Total time <Strong
					aria-label="Workout elapsed time"
					class="ml-2 font-mono text-[20px] text-gray-900 tabular-nums dark:text-gray-100"
				>
					{elapsedClock(elapsed)}
				</Strong>
			</P>{/if}
	</Div><Button
		type="button"
		class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-gray-200 dark:border-gray-700"
		aria-label="Save progress and close guide"
		onclick={onClose}
	>
		<X size={18} />
	</Button>
</Div>
{#if draft.phase !== 'setup'}<Progress
		value={draft.step}
		max={steps.length}
		aria-label="Guided workout progress"
	/>
	<P class="mt-2 mb-6 text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
		{draft.step} / {steps.length} sets and sides recorded. {storageIssue
			? 'Progress is only in memory.'
			: 'Progress is saved on this device.'}
	</P>
{/if}
{#if storageIssue}<P
		role="alert"
		class="mb-5 border-l-2 border-yellow-400 pl-3 text-[13px] max-[720px]:text-[15px]"
	>
		{storageIssue}
	</P>{/if}

{#if draft.phase === 'setup'}<WorkoutSetup
		{draft}
		{onChange}
		onBegin={() => {
			now = Date.now();
			onChange(beginGuide(draft, now));
		}}
	/>
{:else if draft.phase === 'review'}
	<H3 class="mb-3 text-[20px]">Session review</H3><P
		class="mb-5 text-[13px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
	>
		{completed} sets/sides completed; {draft.records.length - completed} skipped or partial.
	</P>
	{#if isLogged}<P role="status" class="mb-5 border-l-2 border-yellow-400 pl-3 text-[15px]">
			{storageIssue
				? 'Workout recorded in memory. Export a backup before closing.'
				: 'Workout saved to your journal.'} Total time: {elapsedClock(elapsed)}. You can edit
			duration, effort, and notes below.
		</P>{/if}
	<Ol class="mb-6 divide-y divide-gray-200 dark:divide-gray-700">
		{#each draft.records as record (record.key)}<Li
				class="flex flex-wrap justify-between gap-2 py-3 text-[12px] max-[720px]:text-[14px]"
			>
				<Span>
					{record.exercise} · set {record.set}{record.side === 'both' ? '' : ` · ${record.side}`}
				</Span><Strong class="font-medium">
					{record.actual}
					{record.mode === 'time' ? 'sec' : 'reps'}{record.isSkipped ? ' · skipped/partial' : ''}
					{#if record.weight !== undefined}
						· {record.weight === 0
							? 'bodyweight'
							: `${record.weight} ${record.weightUnit} / bell`}{/if}
				</Strong>
			</Li>{/each}
	</Ol>
	<Button
		type="button"
		class="min-h-11 rounded-md bg-yellow-400 px-4 text-[13px] font-medium text-gray-950 disabled:opacity-40 max-[720px]:text-[15px]"
		disabled={completed === 0}
		onclick={onReview}
	>
		{isLogged ? 'Edit workout details' : 'Review & save workout'}
	</Button>{#if completed === 0}<P
			class="mt-3 text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
		>
			No completed sets were recorded. Close and discard this guide, or log the session as skipped
			from your schedule.
		</P>{/if}
{:else if draft.phase === 'rest'}
	<Div class="py-5 text-center">
		<Span class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
			{step?.side === 'right'
				? 'Change sides'
				: draft.records.at(-1)?.exercise !== step?.exercise
					? draft.format === 'circuit' && draft.records.at(-1)?.set !== step?.set
						? 'Rest between rounds'
						: 'Rest between exercises'
					: 'Rest between sets'}
		</Span><P
			class="my-5 text-[64px] leading-none font-medium tabular-nums"
			aria-label="Rest time remaining"
		>
			{clock(remaining)}
		</P><P class="text-[14px] max-[720px]:text-[16px]">
			Next: <Strong>{step?.exercise}</Strong> · set {step?.set}{step?.side === 'both'
				? ''
				: ` · ${step?.side} side`}
		</P><Div class="mt-6 flex flex-wrap justify-center gap-3">
			{#if remaining > 0}<Button
					type="button"
					class="inline-flex min-h-11 items-center gap-2 rounded-md border border-gray-200 px-4 dark:border-gray-700"
					onclick={draft.status === 'running' ? pause : start}
				>
					{#if draft.status === 'running'}<Pause size={16} />Pause{:else}<Play
							size={16}
						/>Resume{/if}
				</Button>{/if}<Button
				type="button"
				class="min-h-11 rounded-md bg-yellow-400 px-4 text-[13px] font-medium text-gray-950 max-[720px]:text-[15px]"
				onclick={() => onChange(nextGuideSet(draft))}
			>
				{remaining > 0 ? 'Skip rest' : 'Next set'}
			</Button>
		</Div>
		{#if step}<Div class="mt-6 border-t border-gray-200 pt-5 dark:border-gray-700">
				<P class="mb-3 text-[14px] text-gray-600 dark:text-gray-400">
					Upcoming: {step.dose}
				</P><ExerciseDemo name={step.exercise} isMirrored={step.side === 'right'} />
			</Div>{/if}
	</Div>
{:else if step}
	<Div class="mb-4 flex flex-wrap items-end justify-between gap-3">
		<Div>
			<Span class="mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
				{draft.format === 'circuit' ? 'Round' : 'Set'}
				{step.set} / {draft.session.sets ?? 2}{step.side === 'both'
					? ''
					: ` · ${step.side === 'left' ? 'Left' : 'Right'} side`}
			</Span><H3 class="text-[20px]">{step.exercise}</H3>
		</Div><Strong class="text-[14px] text-yellow-900 max-[720px]:text-[16px] dark:text-yellow-300">
			{step.dose}
		</Strong>
	</Div>
	{#key step.exercise}<ExerciseDemo name={step.exercise} isMirrored={step.side === 'right'} />{/key}
	<Div class="mt-5">
		<WeightControl
			label="Weight per kettlebell"
			unit={draft.weightUnit ?? 'lb'}
			value={draft.weights?.[step.exercise]}
			onChange={(value: number | undefined) => {
				const weights = { ...draft.weights };
				if (value === undefined) delete weights[step.exercise];
				else weights[step.exercise] = value;
				onChange({ ...draft, weights, weightUnit: draft.weightUnit ?? 'lb' });
			}}
		/>
	</Div>
	<P class="my-5 text-[14px] leading-relaxed max-[720px]:text-[16px]">{step.cue}</P>
	<Div
		class="rounded-lg border border-gray-200 bg-gray-50 px-5 py-6 text-center dark:border-gray-700 dark:bg-gray-950"
	>
		<P class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
			{isCounter
				? `Target: ${step.target}–${step.maximum} reps${step.side === 'both' ? '' : ' on this side'}`
				: `Timed work: ${step.target} seconds${step.side === 'both' ? '' : ' on this side'}`}
		</P>
		<P
			class="my-5 text-[64px] leading-none font-medium tabular-nums"
			aria-label={isCounter ? 'Repetition target' : 'Exercise time remaining'}
		>
			{isCounter ? `${step.target}–${step.maximum}` : clock(remaining)}
		</P>
		{#if !isCounter}<Div class="flex flex-wrap justify-center gap-3">
				{#if remaining > 0}<Button
						type="button"
						class="inline-flex min-h-12 items-center gap-2 rounded-md bg-yellow-400 px-5 font-medium text-gray-950"
						onclick={draft.status === 'running' ? pause : start}
					>
						{#if draft.status === 'running'}<Pause size={18} />Pause timer{:else}<Play
								size={18}
							/>{draft.status === 'paused' ? 'Resume timer' : 'Start timer'}{/if}
					</Button>{:else}<P class="font-medium text-yellow-900 dark:text-yellow-300">
						Timer finished. Confirm the set when you are ready.
					</P>{/if}<Button
					type="button"
					class="inline-flex min-h-12 items-center gap-2 rounded-md border border-gray-200 px-4 dark:border-gray-700"
					onclick={() =>
						onChange({
							...draft,
							status: 'ready',
							deadline: null,
							remainingMs: step.target * 1000
						})}
				>
					<RotateCcw size={16} />Reset timer
				</Button>
			</Div>{/if}
	</Div>
	<Div class="mt-5 flex flex-wrap items-center justify-between gap-3">
		<Button
			type="button"
			class="min-h-11 rounded-md bg-yellow-400 px-5 text-[13px] font-medium text-gray-950 disabled:opacity-40 max-[720px]:text-[15px]"
			onclick={() => finishSet()}
		>
			Complete
		</Button><Button
			type="button"
			class="min-h-11 px-2 text-[12px] text-gray-600 underline max-[720px]:text-[14px] dark:text-gray-400"
			onclick={() => finishSet(true)}
		>
			Skip set
		</Button>
	</Div>
	<Div class="mt-6 grid grid-cols-2 gap-4 max-[480px]:grid-cols-1">
		<Label>
			Rest between rounds / sets · seconds<Input
				type="number"
				min="0"
				max="600"
				step="1"
				value={draft.restSeconds}
				onchange={(event) => {
					const seconds = Number(event.currentTarget.value);
					if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 600)
						onChange({ ...draft, restSeconds: seconds });
				}}
			/>
		</Label>
		<Label>
			Rest between exercises · seconds<Input
				type="number"
				min="0"
				max="600"
				step="1"
				value={draft.exerciseRestSeconds ?? draft.restSeconds}
				onchange={(event) => {
					const input = event.currentTarget;
					if (input.validity.valid && input.value !== '')
						onChange({ ...draft, exerciseRestSeconds: Number(input.value) });
				}}
			/>
		</Label>
	</Div>
	<P class="mt-3 text-[11px] text-gray-600 max-[720px]:text-[13px] dark:text-gray-400">
		Recorded loads and rest times are remembered for the next workout. Configure defaults on the
		Settings page.
	</P>
	<P
		class="mt-3 text-[11px] leading-relaxed text-gray-600 max-[720px]:text-[13px] dark:text-gray-400"
	>
		Count your own reps, then press Complete to confirm the displayed target ({step.target}
		{step.mode === 'reps' ? 'reps' : 'seconds'}). Timers are optional and never mark an exercise
		complete automatically. Use Skip set for unfinished work.
	</P>
{/if}
