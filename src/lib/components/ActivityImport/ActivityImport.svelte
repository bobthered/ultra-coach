<script lang="ts">
	import { FileUp, ChevronDown } from 'sveltewind/icons';
	import FitDetails from '#lib/components/FitDetails/FitDetails.svelte';
	import { storeFitFile } from '#lib/state/fit-files.js';
	import { onDestroy } from 'svelte';
	import {
		A,
		Button,
		Checkbox,
		Details,
		Div,
		Form,
		H2,
		H3,
		Input,
		Label,
		Li,
		Option,
		P,
		Section,
		Strong,
		Summary,
		Textarea,
		Ul
	} from 'sveltewind/components';
	import { resolve } from '$app/paths';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import {
		decodeFitActivity,
		fitDuplicate,
		fitMatches,
		saveFitActivity,
		FIT_SIZE_LIMIT,
		type FitActivity
	} from '#lib/training/fit-import.js';
	import {
		dateKey,
		treadmillGain,
		type Entry,
		type Session,
		type TrainingData,
		type Week
	} from '#lib/training/training.js';
	import { sessionLoadDetails } from '#lib/training/training-load.js';
	let {
		data,
		weeks,
		target,
		isAdditional = false,
		onImport,
		onBusyChange
	}: {
		data: TrainingData;
		weeks: Week[];
		target?: Session;
		isAdditional?: boolean;
		onImport: (data: TrainingData) => void;
		onBusyChange?: (isBusy: boolean) => void;
	} = $props();
	const id = $props.id();
	let activity = $state.raw<FitActivity | null>(null);
	let draft = $state<Entry | null>(null);
	let targetId = $state('');
	let surface = $state<'unknown' | 'outdoor' | 'treadmill'>('unknown');
	let isReplaceConfirmed = $state(false);
	let isLoading = $state(false);
	let error = $state('');
	let message = $state('');
	let input = $state<HTMLInputElement | null>(null);
	const matches = $derived(
		draft
			? fitMatches(
					draft,
					target
						? [target]
						: [
								...weeks.flatMap((week) => week.sessions),
								...Object.values(data.addedWorkouts ?? {})
							]
				)
			: []
	);
	const duplicate = $derived(activity ? fitDuplicate(data.entries, activity.source) : undefined);
	const previous = $derived(data.entries[target?.id ?? targetId]);
	const load = $derived(
		draft ? sessionLoadDetails(draft, previous?.heartRateReference ?? data.heartRateSettings) : null
	);
	const isDistance = $derived(draft?.kind === 'run' || draft?.kind === 'race');
	const recordedGain = $derived(activity?.entry.isGainEstimated ? 0 : (activity?.entry.gain ?? 0));
	const updateClimbing = () => {
		if (!draft || !activity || !draft.isGainEstimated) return;
		const original = activity.entry;
		if (surface !== 'treadmill' || draft.treadmillIncline === undefined) {
			draft.gain = recordedGain;
			draft.isGainEstimated = false;
			return;
		}
		// Keep the segment-by-segment total when the original values are restored.
		draft.gain =
			original.isGainEstimated &&
			draft.treadmillIncline === original.treadmillIncline &&
			draft.miles === original.miles
				? original.gain
				: treadmillGain(draft.miles ?? 0, draft.treadmillIncline);
	};
	const changeSurface = () => {
		if (!draft || !activity) return;
		if (surface === 'treadmill' && draft.treadmillIncline === undefined && !draft.gain) {
			draft.treadmillIncline = activity.entry.treadmillIncline;
			draft.isGainEstimated = activity.entry.isGainEstimated;
		}
		updateClimbing();
		if (surface !== 'treadmill') {
			delete draft.treadmillIncline;
			delete draft.isGainEstimated;
		}
	};
	$effect(() => {
		if (targetId && !matches.some((session) => session.id === targetId)) targetId = '';
	});
	$effect(() => onBusyChange?.(isLoading || draft !== null));
	onDestroy(() => onBusyChange?.(false));
	const reset = () => {
		activity = null;
		draft = null;
		targetId = '';
		isReplaceConfirmed = false;
		error = '';
	};
	const readFile = async (file: Blob, name: string) => {
		if (isLoading) return;
		reset();
		message = '';
		isLoading = true;
		try {
			if (file.size > FIT_SIZE_LIMIT) throw new Error('Choose a FIT file no larger than 10 MB.');
			const decoded = await decodeFitActivity(new Uint8Array(await file.arrayBuffer()), name);
			activity = decoded;
			draft = structuredClone(decoded.entry);
			surface = draft.surface ?? 'unknown';
			targetId =
				isAdditional && !target
					? ''
					: (fitMatches(
							draft,
							target
								? [target]
								: [
										...weeks.flatMap((week) => week.sessions),
										...Object.values(data.addedWorkouts ?? {})
									]
						).find((session) => target || !data.entries[session.id])?.id ?? '');
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not read this FIT activity.';
		} finally {
			isLoading = false;
		}
	};
	const pasteText = (text: string) => {
		if (isLoading) return;
		const encoded = text.trim().replace(/\s/g, '');
		if (encoded.length > Math.ceil(FIT_SIZE_LIMIT / 3) * 4) {
			error = 'Choose a FIT file no larger than 10 MB.';
			return;
		}
		if (encoded.length >= 20 && /^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
			try {
				const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
				if (String.fromCharCode(...bytes.slice(8, 12)) === '.FIT') {
					void readFile(new Blob([bytes]), 'clipboard.fit');
					return;
				}
			} catch {
				/* Fall through to the clipboard instructions. */
			}
		}
		error =
			'The clipboard has no readable FIT attachment. On iPhone, use the FIT Shortcut below or Choose FIT file. A filename alone cannot be imported.';
	};
	const paste = (event: ClipboardEvent) => {
		event.preventDefault();
		if (isLoading) return;
		const files = Array.from(event.clipboardData?.files ?? []);
		if (files.length === 1) void readFile(files[0], files[0].name || 'clipboard.fit');
		else if (files.length > 1) error = 'Paste one FIT activity at a time.';
		else pasteText(event.clipboardData?.getData('text/plain') ?? '');
	};
	const pasteButton = async () => {
		error = '';
		try {
			if (!navigator.clipboard?.read)
				throw new Error('Long-press the paste field and choose Paste.');
			const items = await navigator.clipboard.read();
			let clipboardText = '';
			for (const item of items) {
				const type = item.types.find((type) =>
					['application/octet-stream', 'application/vnd.ant.fit', 'application/fit'].includes(type)
				);
				if (type) {
					await readFile(await item.getType(type), 'clipboard.fit');
					return;
				}
				if (item.types.includes('text/plain'))
					clipboardText = await (await item.getType('text/plain')).text();
			}
			pasteText(clipboardText);
		} catch {
			error =
				'Clipboard access was unavailable. Long-press the paste field and choose Paste, or use Choose FIT file.';
		}
	};
	const save = async () => {
		if (!activity || !draft || isLoading) return;
		const imported = activity;
		isLoading = true;
		error = '';
		try {
			const entry = { ...draft };
			if (isDistance && surface !== 'unknown') entry.surface = surface;
			else delete entry.surface;
			if (entry.activityMode !== 'ruck') delete entry.packWeightLb;
			const session = target ?? matches.find((session) => session.id === targetId) ?? null;
			const isConfirmed = isReplaceConfirmed;
			const prepare = () => saveFitActivity(data, imported, entry, session, isConfirmed);
			prepare();
			await storeFitFile(imported.source.checksum, imported.bytes);
			onImport(prepare());
			reset();
			message = 'Activity imported. Your journal, weekly totals, and progress charts are updated.';
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not save this activity.';
		} finally {
			isLoading = false;
		}
	};
</script>

<Section
	aria-labelledby={`${id}-title`}
	class="fit-import mb-4 min-w-0 rounded-2xl bg-gray-100 px-3 py-1 dark:bg-gray-800 [&:has(>details[open])]:pb-4"
>
	<Details class="group/import">
		<Summary
			class="flex min-h-12 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden"
		>
			<FileUp size={19} aria-hidden="true" />
			<H2 id={`${id}-title`} class="flex-1 text-[15px] font-semibold">
				Import activity from COROS
			</H2><ChevronDown
				class="transition-transform group-open/import:rotate-180"
				aria-hidden="true"
				size={18}
			/>
		</Summary>
		<P id={`${id}-help`} class="mt-2 text-[14px] text-gray-600 dark:text-gray-400">
			In COROS, export as FIT. On iPhone, use the Shortcut below to copy the data, then paste it
			here. Files stay on this device.
		</P>
		<Label class="mt-4 block">
			Paste copied FIT activity<Textarea
				rows={2}
				aria-describedby={`${id}-help`}
				placeholder="Long-press here and choose Paste"
				onpaste={paste}
				disabled={isLoading}
			/>
		</Label>
		<Div class="mt-3 flex flex-wrap gap-3">
			<Button
				type="button"
				class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
				disabled={isLoading}
				onclick={() => void pasteButton()}
			>
				Paste from clipboard
			</Button>
			<Button
				type="button"
				class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
				disabled={isLoading}
				onclick={() => input?.click()}
			>
				Choose FIT file
			</Button>
			<Input
				type="file"
				accept=".fit,application/vnd.ant.fit,application/octet-stream"
				aria-label="Choose FIT activity file"
				class="hidden"
				bind:element={input}
				onchange={(event) => {
					const file = event.currentTarget.files?.[0];
					if (file) void readFile(file, file.name);
					event.currentTarget.value = '';
				}}
			/>
		</Div>
		<Details class="mt-3 text-[14px]">
			<Summary class="min-h-12 cursor-pointer py-3">
				iPhone FIT Shortcut without saving to Files
			</Summary>
			<P>
				In Shortcuts, create a shortcut that appears in the share sheet and accepts Files. Add
				Base64 Encode with Shortcut Input, then Copy to Clipboard with the encoded result. In the
				COROS FIT share sheet, run the shortcut and paste its output here.
			</P>
		</Details>
		{#if isLoading}<P role="status" class="mt-4 text-[14px]">
				{draft ? 'Saving FIT activity...' : 'Reading FIT activity...'}
			</P>{/if}
		{#if activity && draft}<Form
				class="mt-6 border-t border-gray-200 pt-5 dark:border-gray-700"
				onsubmit={(event) => {
					event.preventDefault();
					void save();
				}}
				aria-label="Review FIT activity"
			>
				<H3 class="text-[18px] font-medium">Review before importing</H3>
				<P class="mt-2 text-[14px] text-gray-600 dark:text-gray-400">
					{activity.device} / {activity.sport} / {activity.laps} laps / {activity.records.toLocaleString()}
					records
				</P>
				<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
					Active time: {(activity.timerSeconds / 60).toFixed(2)} min / Elapsed: {(
						activity.elapsedSeconds / 60
					).toFixed(2)} min. Activity date uses the recording timezone when available.
				</P>
				<FitDetails {activity} />
				{#if activity.warnings.length}<Ul
						class="mt-3 list-disc space-y-2 pl-5 text-[14px] text-yellow-950 dark:text-yellow-100"
					>
						{#each activity.warnings as warning (warning)}<Li>{warning}</Li>{/each}
					</Ul>{/if}
				{#if duplicate}<P role="alert" class="mt-4 text-[15px] text-red-700 dark:text-red-400">
						Already imported. The workout is already in your journal.
					</P>{#if data.entries[duplicate]?.importedActivity?.checksum === activity.source.checksum}
						<Button
							type="button"
							class="mt-2 rounded-xl border border-gray-300 px-3 dark:border-gray-700"
							disabled={isLoading}
							onclick={async () => {
								if (!activity || !duplicate) return;
								const imported = activity;
								isLoading = true;
								try {
									await storeFitFile(imported.source.checksum, imported.bytes);
									const existing = data.entries[duplicate];
									if (existing?.importedActivity?.checksum === imported.source.checksum) {
										onImport({
											...data,
											entries: {
												...data.entries,
												[duplicate]: {
													...existing,
													importedActivity: imported.source
												}
											}
										});
									}
									reset();
									message = 'FIT data refreshed for the existing activity.';
								} catch {
									error = 'Could not restore the FIT file on this device.';
								} finally {
									isLoading = false;
								}
							}}
						>
							Refresh FIT data
						</Button>
					{/if}{/if}
				<Div class="mt-5 grid min-w-0 gap-5 min-[640px]:grid-cols-2">
					<Label>
						Activity date<Input
							type="date"
							bind:value={draft.date}
							max={dateKey(new Date())}
							required
						/>
					</Label>
					<Label>
						Activity title<Input
							type="text"
							value={targetId
								? (matches.find((session) => session.id === targetId)?.title ?? draft.title)
								: draft.title}
							oninput={(event) => {
								if (draft) draft.title = event.currentTarget.value;
							}}
							disabled={Boolean(targetId)}
							maxlength={100}
							required
						/>
					</Label>
					{#if isDistance}
						<ChoiceTabs
							label="Activity"
							bind:value={draft.activityMode}
							options={[
								{ value: 'run', title: 'Run' },
								{ value: 'walk', title: 'Walk' },
								{ value: 'ruck', title: 'Ruck' }
							]}
						/>
						<ChoiceTabs
							label="Actual surface"
							bind:value={surface}
							onChange={changeSurface}
							options={[
								{ value: 'unknown', title: 'Unspecified' },
								{ value: 'outdoor', title: 'Outdoors' },
								{ value: 'treadmill', title: 'Treadmill' }
							]}
						/>
						<NumberInput
							label="Imported distance / mi"
							min="0"
							max="200"
							step="0.001"
							increment={0.1}
							bind:value={draft.miles}
							oninput={updateClimbing}
							required
						/>
						{#if surface === 'treadmill'}
							<NumberInput
								label="Average incline / %"
								min="0"
								max="30"
								step="0.01"
								increment={0.5}
								placeholder="Optional"
								bind:value={draft.treadmillIncline}
								oninput={() => {
									if (!draft || recordedGain > 0) return;
									draft.isGainEstimated = true;
									updateClimbing();
								}}
							/>
						{/if}
						<NumberInput
							label="Imported climbing / ft"
							min="0"
							max="100000"
							step="1"
							increment={50}
							bind:value={draft.gain}
							oninput={() => {
								if (draft?.isGainEstimated) draft.isGainEstimated = false;
							}}
							required
						/>
						{#if draft.isGainEstimated}
							<P class="self-center text-sm text-gray-600 dark:text-gray-400" aria-live="polite">
								Estimated ascent from distance and incline. Edit climbing to override.
							</P>
						{/if}
						{#if draft.activityMode === 'ruck'}<NumberInput
								label="Pack weight / lb"
								min="0.1"
								max="300"
								step="0.1"
								increment={5}
								bind:value={draft.packWeightLb}
								required
							/>{/if}
					{/if}
					<NumberInput
						label="Imported duration / minutes"
						min="0.01"
						max="10000"
						step="0.01"
						increment={1}
						bind:value={draft.minutes}
						required
					/>
					<NumberInput
						label="Imported average heart rate / bpm"
						min="30"
						max="250"
						step="1"
						bind:value={draft.averageHeartRate}
					/>
					<Label class="col-span-full">
						Record against<Select
							value={target?.id ?? targetId}
							disabled={Boolean(target)}
							onchange={(event: Event & { currentTarget: HTMLSelectElement }) => {
								targetId = event.currentTarget.value;
								isReplaceConfirmed = false;
							}}
						>
							<Option value="">
								Additional activity
							</Option>{#each target ? [target] : matches as session (session.id)}<Option
									value={session.id}
								>
									{session.title}{data.entries[session.id] ? ' (already recorded)' : ''}
								</Option>{/each}
						</Select>
					</Label>
					{#if matches.some((session) => data.entries[session.id])}<P
							class="col-span-full text-[14px] text-gray-600 dark:text-gray-400"
						>
							There is already a log for a compatible workout on this date. Select it to update
							totals instead of counting the same activity twice.
						</P>{/if}
					{#if target && !matches.length}<P role="alert" class="col-span-full text-[14px]">
							This file does not match the workout date or activity type. Check the date or import
							it as a separate activity in Journal.
						</P>{/if}
					{#if previous}<Div class="col-span-full">
							<Checkbox bind:checked={isReplaceConfirmed}>
								Replace existing totals and HR; keep notes and guided exercise records
							</Checkbox>
						</Div>{/if}
					<Label class="col-span-full">
						Import notes<Textarea rows={2} bind:value={draft.notes} maxlength={5000} />
					</Label>
				</Div>
				<P class="mt-4 text-[15px]">
					<Strong>
						{load === null
							? 'HR load unavailable'
							: `${load.load.toLocaleString()} TRIMP (${load.method})`}
					</Strong>{#if load === null}
						/ Add duration, average HR, and <A
							href={resolve('/settings/heart-rate')}
							class="underline"
						>
							heart-rate settings
						</A>.{/if}
				</P>
				<P class="mt-2 text-[13px] text-gray-600 dark:text-gray-400">
					The original FIT file stays on this device for charts. HR load uses the recorded samples
					when coverage is sufficient.
				</P>
				<Div class="mt-5 flex flex-wrap gap-3">
					<Button
						type="submit"
						class="rounded-xl bg-yellow-400 px-4 font-semibold text-gray-950"
						disabled={isLoading ||
							Boolean(duplicate) ||
							Boolean(target && !matches.length) ||
							(Boolean(previous) && !isReplaceConfirmed)}
					>
						Import activity
					</Button><Button
						type="button"
						class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
						disabled={isLoading}
						onclick={reset}
					>
						Cancel import
					</Button>
				</Div>
			</Form>{/if}
		{#if error}<P role="alert" class="mt-4 text-[15px] text-red-700 dark:text-red-400">
				{error}
			</P>{/if}
	</Details>
	{#if message}<P role="status" class="mt-3 text-[15px]">{message}</P>{/if}
</Section>
