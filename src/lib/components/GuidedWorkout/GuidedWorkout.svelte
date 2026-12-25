<script lang="ts">
	import { isRoundEmom } from '#lib/training/routines.js';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import { onMount } from 'svelte';
	import { Button, Div, H2, H3, Li, Ol, P, Progress, Span, Strong } from 'sveltewind/components';
	import { X, Pause, Play, RotateCcw } from 'sveltewind/icons';
	import ExerciseDemo from '#lib/components/ExerciseDemo/ExerciseDemo.svelte';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import WorkoutSetup from '#lib/components/WorkoutSetup/WorkoutSetup.svelte';
	import ExerciseTarget from '#lib/components/ExerciseTarget/ExerciseTarget.svelte';
	import {
		advanceEmom,
		changeGuideTarget,
		completeGuideSet,
		beginGuide,
		guideElapsed,
		elapsedClock,
		guideRemaining,
		guideSteps,
		nextGuideSet,
		pauseGuideTimer,
		pauseGuideWorkout,
		resumeGuideWorkout,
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
	let isSettings = $state(false);
	let recordPage = $state(0);
	const steps = $derived(guideSteps(draft.session, draft.format ?? 'sets', draft.targets));
	const step = $derived(steps[draft.step]);
	const remaining = $derived(Math.ceil(guideRemaining(draft, now) / 1000));
	const completed = $derived(draft.records.filter((record) => !record.isSkipped).length);
	const elapsed = $derived(guideElapsed(draft, now));
	const isSharedMinute = $derived(isRoundEmom(draft.session.routine));
	const minute = $derived(steps[draft.phase === 'rest' ? draft.step - 1 : draft.step]?.set ?? 1);
	const isEmom = $derived(draft.format === 'emom');
	const isCounter = $derived(draft.phase === 'work' && step?.mode === 'reps');
	const clock = (seconds: number) =>
		`${Math.floor(seconds / 60)
			.toString()
			.padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
	onMount(() => {
		const timer = window.setInterval(() => {
			now = Date.now();
			const next = advanceEmom(draft, now);
			if (next !== draft) onChange(next);
		}, 200);
		return () => window.clearInterval(timer);
	});
	const start = () => {
		now = Date.now();
		onChange(isEmom ? resumeGuideWorkout(draft, now) : startGuideTimer(draft, now));
	};
	const pause = () => {
		now = Date.now();
		onChange(isEmom ? pauseGuideWorkout(draft, now) : pauseGuideTimer(draft, now));
	};
	const finishSet = (isSkipped = false) => {
		now = Date.now();
		const active = advanceEmom(draft, now);
		onChange(active === draft ? completeGuideSet(draft, now, isSkipped) : active);
	};
</script>

<Div
	class="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] min-[700px]:px-8"
>
	<Div class="flex shrink-0 items-start justify-between gap-3 pr-16">
		<Div class="min-w-0">
			<Span class="block text-[12px] text-gray-600 dark:text-gray-400">
				Guided strength · {draft.session.sets ?? 2}
				{isEmom
					? 'EMOM rounds'
					: draft.format === 'circuit'
						? 'circuit rounds'
						: 'sets per exercise'}
			</Span>
			<H2 id="guide-title" class="font-display text-[21px] font-normal tracking-normal uppercase">
				{draft.session.title}
			</H2>
			{#if draft.phase !== 'setup'}<P class="text-[13px] text-gray-600 dark:text-gray-400">
					Total time <Strong
						aria-label="Workout elapsed time"
						class="ml-2 text-[18px] font-semibold text-gray-900 tabular-nums dark:text-gray-100"
					>
						{elapsedClock(elapsed)}
					</Strong>
				</P>{/if}
		</Div>
		<Button
			type="button"
			class="absolute top-[max(12px,env(safe-area-inset-top))] right-[max(16px,env(safe-area-inset-right))] z-20 inline-flex min-w-12 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
			aria-label="Save progress and close guide"
			onclick={onClose}
		>
			<X size={22} />
		</Button>
	</Div>
	{#if draft.phase !== 'setup'}<Div class="shrink-0">
			<Progress
				class="mt-0 h-1.5"
				value={draft.step}
				max={steps.length}
				aria-label="Guided workout progress"
			/><P class="mt-1 text-[12px] text-gray-600 dark:text-gray-400">
				{#if isSharedMinute}{completed / (steps.length / (draft.session.sets ?? 1))} / {draft
						.session.sets} rounds completed{:else}{draft.step} / {steps.length} sets and sides recorded.{/if}
			</P>
		</Div>{/if}
	{#if storageIssue}<P role="alert" class="shrink-0 border-l-2 border-yellow-400 pl-2 text-[12px]">
			{storageIssue}
		</P>{/if}
	<Div class="min-h-0 flex-1">
		{#if draft.phase === 'setup'}
			<WorkoutSetup
				{draft}
				{onChange}
				onBegin={() => {
					now = Date.now();
					onChange(beginGuide(draft, now));
				}}
			/>
		{:else if draft.phase === 'review'}
			<Div
				class="flex h-full min-h-0 flex-col gap-3 min-[700px]:grid min-[700px]:grid-cols-2 min-[700px]:grid-rows-[minmax(0,1fr)_auto] min-[700px]:gap-x-8"
			>
				<Div class="flex flex-col gap-3">
					<H3 class="text-[20px]">Session review</H3>
					<P class="text-[14px]">
						{completed} sets/sides completed; {draft.records.length - completed} skipped or partial.
					</P>
					{#if isLogged}<P role="status" class="border-l-2 border-yellow-400 pl-3 text-[14px]">
							{storageIssue
								? 'Workout recorded in memory. Export a backup before closing.'
								: 'Workout saved to your journal.'} Total time: {elapsedClock(elapsed)}.
						</P>{/if}
					{#if completed === 0}<P class="text-[12px]">
							No completed sets were recorded. Close and discard this guide, or log the session as
							skipped from your schedule.
						</P>{/if}
				</Div>
				<Ol
					class="min-h-0 flex-1 divide-y divide-gray-200 min-[700px]:col-start-2 min-[700px]:row-start-1 dark:divide-gray-700"
					aria-label="Recorded sets"
				>
					{#each draft.records.slice(recordPage * 3, recordPage * 3 + 3) as record (record.key)}<Li
							class="py-2 text-[14px]"
						>
							<Span class="block">
								{record.exercise} · set {record.set}{record.side === 'both'
									? ''
									: ` · ${record.side}`}
							</Span><Strong class="font-medium">
								{record.actual}
								{record.mode === 'time' ? 'sec' : 'reps'}{record.isSkipped
									? ' · skipped/partial'
									: ''}{#if record.weight !== undefined}
									· {record.weight === 0
										? 'bodyweight'
										: `${record.weight} ${record.weightUnit} / bell`}{/if}
							</Strong>
						</Li>{/each}
				</Ol>
				<Div
					class="flex shrink-0 items-center justify-between gap-2 min-[700px]:col-start-2 min-[700px]:row-start-2"
					aria-label="Recorded sets pagination"
				>
					<Button
						type="button"
						class="px-3 underline"
						disabled={recordPage === 0}
						onclick={() => recordPage--}
					>
						Previous
					</Button><Span class="text-[13px]">
						{recordPage + 1} / {Math.max(1, Math.ceil(draft.records.length / 3))}
					</Span><Button
						type="button"
						class="px-3 underline"
						disabled={(recordPage + 1) * 3 >= draft.records.length}
						onclick={() => recordPage++}
					>
						Next
					</Button>
				</Div>
				<Button
					type="button"
					class="shrink-0 rounded-full bg-yellow-400 px-4 font-semibold text-gray-950 disabled:opacity-40 min-[700px]:col-start-1 min-[700px]:row-start-2"
					disabled={completed === 0}
					onclick={onReview}
				>
					{isLogged ? 'Edit workout details' : 'Review & save workout'}
				</Button>
			</Div>
		{:else if isSharedMinute}
			<Div class="mx-auto flex h-full max-w-xl flex-col gap-3">
				<Div
					class="flex shrink-0 items-center justify-between gap-2 rounded-2xl bg-gray-100 px-4 py-3 dark:bg-gray-800"
				>
					<Div>
						<P class="text-sm font-semibold">Minute {minute} of {draft.session.sets}</P>
						<Strong class="text-lg">
							{draft.status === 'paused'
								? 'Paused'
								: draft.phase === 'work'
									? 'Whole round'
									: minute === draft.session.sets
										? 'Final rest'
										: 'Rest'}
						</Strong>
					</Div>
					<Strong
						class="font-display text-[clamp(42px,8dvh,72px)] leading-none tabular-nums"
						aria-label={draft.phase === 'work' ? 'Minute remaining' : 'Rest time remaining'}
					>
						{clock(remaining)}
					</Strong>
				</Div>
				<Ol
					aria-label="Movements this minute"
					class="min-h-0 flex-1 divide-y divide-gray-200 overflow-y-auto dark:divide-gray-800"
				>
					{#each steps.filter((item) => item.set === minute) as item, i (item.key)}
						{@const weight = draft.weights?.[item.weightKey]}
						<Li class="flex items-center gap-3 py-[clamp(6px,1.6dvh,16px)]">
							<Span
								class="flex size-7 shrink-0 items-center justify-center rounded-full bg-yellow-400 text-sm font-bold text-gray-950"
							>
								{i + 1}
							</Span>
							<Div class="min-w-0 flex-1 wrap-anywhere">
								<Strong class="text-base">{item.exercise}</Strong>
								{#if item.side !== 'both' || item.group}<P
										class="text-sm text-gray-600 dark:text-gray-400"
									>
										{item.side === 'both' ? '' : item.side}
										{item.group ?? ''}
									</P>{/if}
							</Div>
							<Div class="shrink-0 text-right tabular-nums">
								<Strong>{item.target} {item.mode === 'time' ? 'sec' : 'reps'}</Strong>
								{#if weight !== undefined}<P class="text-sm text-gray-600 dark:text-gray-400">
										{weight === 0 ? 'Bodyweight' : weight + ' ' + draft.weightUnit}
									</P>{/if}
							</Div>
						</Li>
					{/each}
				</Ol>
				<Div class="flex shrink-0 items-center gap-2">
					<Button
						type="button"
						class="rounded-full bg-gray-100 px-4 font-semibold dark:bg-gray-800"
						onclick={draft.status === 'running' ? pause : start}
					>
						{draft.status === 'running' ? 'Pause' : 'Resume'}
					</Button>
					{#if draft.phase === 'work'}
						<Button
							type="button"
							class="flex-1 rounded-full bg-yellow-400 px-3 font-semibold text-gray-950 disabled:opacity-50"
							disabled={draft.status === 'paused'}
							onclick={() => finishSet()}
						>
							Complete round
						</Button>
					{:else}<P class="flex-1 text-center text-sm">
							{minute === draft.session.sets
								? 'Session review after this minute'
								: 'Next round starts automatically'}
						</P>{/if}
				</Div>
			</Div>
		{:else if draft.phase === 'rest'}
			<Div
				class="flex h-full min-h-0 flex-col gap-2 text-center min-[700px]:grid min-[700px]:grid-cols-2 min-[700px]:items-center min-[700px]:gap-8"
			>
				<Div class="shrink-0">
					<Span class="text-[14px] text-gray-600 dark:text-gray-400">
						{steps[draft.step - 1]?.groupRest !== undefined
							? 'Set rest'
							: isEmom
								? 'Rest until the minute ends'
								: step?.side === 'right'
									? 'Change sides'
									: draft.records.at(-1)?.exercise !== step?.exercise
										? draft.format === 'circuit' && draft.records.at(-1)?.set !== step?.set
											? 'Rest between rounds'
											: 'Rest between exercises'
										: 'Rest between sets'}
					</Span>
					<P
						class="my-2 font-display text-[clamp(40px,9dvh,80px)] leading-none font-normal tracking-normal tabular-nums"
						aria-label="Rest time remaining"
					>
						{clock(remaining)}
					</P>
					<P class="text-[16px]">
						{#if !step}Final minute · Session review up next{:else}Next: <Strong>
								{step?.exercise}
							</Strong> · set {step?.set}{step?.side === 'both' ? '' : ` · ${step?.side} side`}{/if}
					</P>
					{#if step}<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
							Upcoming: {step.dose}
						</P>{/if}
				</Div>
				{#if step}<Div class="min-h-0 flex-1 min-[700px]:row-span-2 min-[700px]:h-full">
						<ExerciseDemo name={step.exercise} isMirrored={step.side === 'right'} isCompact />
					</Div>{/if}
				<Div class="flex shrink-0 justify-center gap-3">
					{#if remaining > 0}<Button
							type="button"
							class="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 dark:border-gray-700"
							onclick={draft.status === 'running' ? pause : start}
						>
							{#if draft.status === 'running'}<Pause size={16} />Pause{:else}<Play
									size={16}
								/>Resume{/if}
						</Button>{/if}
					{#if !isEmom}<Button
							type="button"
							class="rounded-full bg-yellow-400 px-5 font-semibold text-gray-950"
							onclick={() => onChange(nextGuideSet(draft))}
						>
							{remaining > 0 ? 'Skip rest' : 'Next set'}
						</Button>{/if}
				</Div>
			</Div>
		{:else if step}
			<Div
				class={`flex h-full min-h-0 flex-col gap-2 ${!isSettings ? 'min-[700px]:grid min-[700px]:grid-cols-2 min-[700px]:grid-rows-[auto_minmax(0,1fr)_auto] min-[700px]:gap-x-8' : ''}`}
			>
				<Div class="flex shrink-0 items-start justify-between gap-3">
					<Div>
						<Span class="block text-[13px] text-gray-600 dark:text-gray-400">
							{step.group ? step.group + ' · ' : ''}{draft.format !== 'sets' ? 'Round' : 'Set'}
							{step.set} / {draft.session.sets ?? 2}{step.side === 'both'
								? ''
								: ` · ${step.side === 'left' ? 'Left' : 'Right'} side`}
						</Span><H3 class="text-[20px]">{step.exercise}</H3>
					</Div><Strong class="shrink-0 text-[16px] text-yellow-900 dark:text-yellow-300">
						{step.dose}
					</Strong>
				</Div>
				{#if isSettings}
					<Div class="grid min-h-0 flex-1 content-center items-end gap-3 min-[700px]:grid-cols-3">
						<ExerciseTarget
							name={step.exercise}
							dose={step.dose}
							value={step.target}
							onChange={(value: number) => onChange(changeGuideTarget(draft, step.exercise, value))}
						/>
						<Div>
							<NumberInput
								label="Rest between rounds / sets · seconds"
								type="number"
								min="0"
								max="600"
								step="1"
								value={draft.restSeconds}
								onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
									const input = event.currentTarget;
									if (input.validity.valid && input.value !== '')
										onChange({ ...draft, restSeconds: Number(input.value) });
								}}
							/>
						</Div>
						<Div>
							<NumberInput
								label="Rest between exercises · seconds"
								type="number"
								min="0"
								max="600"
								step="1"
								value={draft.exerciseRestSeconds ?? draft.restSeconds}
								onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
									const input = event.currentTarget;
									if (input.validity.valid && input.value !== '')
										onChange({ ...draft, exerciseRestSeconds: Number(input.value) });
								}}
							/>
						</Div>
						<P
							class="col-span-full text-[14px] text-gray-600 dark:text-gray-400 [@media(max-height:650px)]:hidden"
						>
							Changes apply to this exercise and its remaining rounds.
						</P>
					</Div>
				{:else}
					<Div
						class="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-2 min-[700px]:contents"
					>
						<Div
							class="min-h-0 min-[700px]:col-start-1 min-[700px]:row-span-2 min-[700px]:row-start-2"
						>
							{#key step.exercise}<ExerciseDemo
									name={step.exercise}
									isMirrored={step.side === 'right'}
									isCompact
								/>{/key}
						</Div>
						<Div
							class="flex flex-col justify-center gap-2 min-[700px]:col-start-2 min-[700px]:row-span-2 min-[700px]:row-start-1"
						>
							<WeightControl
								isCompact
								label="Weight per kettlebell"
								unit={draft.weightUnit ?? 'lb'}
								value={draft.weights?.[step.weightKey]}
								onChange={(value: number | undefined) => {
									const weights = { ...draft.weights };
									if (value === undefined) delete weights[step.weightKey];
									else weights[step.weightKey] = value;
									onChange({ ...draft, weights, weightUnit: draft.weightUnit ?? 'lb' });
								}}
							/>
							<P class="text-[14px] leading-snug">{step.cue}</P>
							{#if isEmom}
								<Div
									class="flex items-center justify-between rounded-xl bg-gray-100 px-3 py-1 dark:bg-gray-950"
								>
									<Div>
										<Span class="block text-xs">Minute {draft.step + 1} of {steps.length}</Span>
										<Strong
											aria-label="Minute remaining"
											class="font-display text-4xl tabular-nums"
										>
											{clock(remaining)}
										</Strong>
									</Div>
									{#if !isCounter}<Strong>
											{Math.max(0, remaining - 60 + step.target)}s work
										</Strong>{/if}
									<Button
										type="button"
										class="px-3"
										onclick={draft.status === 'running' ? pause : start}
									>
										{draft.status === 'running' ? 'Pause' : 'Resume'}
									</Button>
								</Div>
							{:else if !isCounter}<Div
									class="flex items-center justify-between gap-2 rounded-xl bg-gray-50 px-2 dark:bg-gray-950"
								>
									<Strong
										class="font-mono text-[30px] leading-none tabular-nums"
										aria-label="Exercise time remaining"
									>
										{clock(remaining)}
									</Strong>
									{#if remaining > 0}<Button
											type="button"
											class="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 dark:border-gray-700"
											onclick={draft.status === 'running' ? pause : start}
										>
											{#if draft.status === 'running'}<Pause size={16} />Pause timer{:else}<Play
													size={16}
												/>{draft.status === 'paused' ? 'Resume timer' : 'Start timer'}{/if}
										</Button>{:else}<P class="text-[13px]">
											Timer finished. Confirm the set when you are ready.
										</P>{/if}
									<Button
										type="button"
										aria-label="Reset timer"
										class="inline-flex min-w-12 items-center justify-center"
										onclick={() =>
											onChange({
												...draft,
												status: 'ready',
												deadline: null,
												remainingMs: step.target * 1000
											})}
									>
										<RotateCcw size={18} />
									</Button>
								</Div>{/if}
						</Div>
					</Div>
				{/if}
				<Div
					class="flex shrink-0 items-center justify-between gap-2 min-[700px]:col-start-2 min-[700px]:row-start-3"
				>
					{#if !draft.session.routine}<Button
							type="button"
							class="px-2 text-[13px] underline"
							onclick={() => (isSettings = !isSettings)}
						>
							{isSettings ? 'Back to exercise' : 'Workout settings'}
						</Button>{/if}
					{#if !isSettings && !(isEmom && draft.status === 'paused')}<Button
							type="button"
							class="px-2 text-[14px] text-gray-600 underline dark:text-gray-400"
							onclick={() => finishSet(true)}
						>
							Skip set
						</Button>{#if !isEmom || isCounter}<Button
								type="button"
								class="rounded-full bg-yellow-400 px-6 font-semibold text-gray-950"
								onclick={() => finishSet()}
							>
								Complete
							</Button>{/if}{/if}
				</Div>
			</Div>
		{/if}
	</Div>
</Div>
