<script lang="ts">
	import {
		Button,
		Details,
		Div,
		H3,
		Label,
		Line,
		Option,
		P,
		Path,
		Pre,
		Span,
		Summary,
		Svg
	} from 'sveltewind/components';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import { decodeFitActivity, type FitActivity } from '#lib/training/fit-import.js';
	import { fitSeries, fitPlot } from '#lib/training/fit-series.js';
	import type { FitSource } from '#lib/training/fit-source.js';
	import { readFitFile } from '#lib/state/fit-files.js';
	let { activity, source }: { activity?: FitActivity; source?: FitSource } = $props();
	let saved = $state.raw<FitActivity | null>(null);
	let isLoading = $state(false);
	let error = $state('');
	const current = $derived(activity ?? saved);
	const charts = $derived(
		current
			? fitSeries(current.messages, current.source.startedAt).map((series) => ({
					...series,
					plot: fitPlot(series.points)
				}))
			: []
	);
	const groups = $derived(
		current
			? Object.entries<unknown>({ ...current.messages }).filter(
					(pair): pair is [string, unknown[]] => Array.isArray(pair[1])
				)
			: []
	);
	let selectedGroup = $state('');
	let page = $state(0);
	let isFieldsOpen = $state(false);
	const group = $derived(
		groups.find(([key]) => key === selectedGroup) ??
			groups.find(([key]) => key === 'sessionMesgs') ??
			groups[0]
	);
	const rows: unknown[] = $derived(group?.[1] ?? []);
	const pageSize = 20;
	const number = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
	const load = async () => {
		if (!source || isLoading) return;
		isLoading = true;
		error = '';
		try {
			const bytes = await readFitFile(source.checksum);
			if (!bytes)
				throw new Error(
					'The original FIT file is unavailable on this device. Reopen the original export in the importer to restore its details.'
				);
			saved = await decodeFitActivity(bytes, source.fileName);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not open the FIT details.';
		} finally {
			isLoading = false;
		}
	};
</script>

<Details class="my-4 min-w-0 rounded-lg border border-gray-200 px-3 dark:border-gray-700">
	<Summary class="min-h-12 cursor-pointer py-3 font-medium">FIT charts &amp; data</Summary>
	{#if current}
		<Div class="grid min-w-0 gap-3 pb-3 sm:grid-cols-2">
			{#each charts as chart (chart.label)}
				<Div class="min-w-0 rounded-md bg-gray-50 p-3 dark:bg-gray-950">
					<H3 class="text-[15px] font-medium">{chart.label}</H3>
					{#if chart.summary !== undefined}<P class="text-[14px]">
							{number(chart.summary)}
							{chart.unit}
							{chart.label.startsWith('Calories') ? 'total' : 'session average'}
						</P>{/if}
					{#if chart.plot}
						<Svg
							role="img"
							aria-label={`${chart.label} over elapsed time in ${chart.unit}`}
							viewBox="0 0 320 96"
							class="mt-2 w-full"
						>
							<Line x1="6" x2="314" y1="88" y2="88" class="stroke-gray-300 dark:stroke-gray-700" />
							<Path
								d={chart.plot.path}
								fill="none"
								stroke-width="1.5"
								stroke-linecap="round"
								class="stroke-yellow-700 dark:stroke-yellow-300"
							/>
						</Svg>
						<P class="text-[13px] text-gray-600 dark:text-gray-400">
							0–{number(chart.plot.end)} min · {number(chart.plot.min)}–{number(chart.plot.max)}
							{chart.unit}
						</P>
					{:else}<P class="mt-2 text-[14px] text-gray-600 dark:text-gray-400">
							No time series in this export.
						</P>{/if}
				</Div>
			{/each}
		</Div>
		<Details
			class="border-t border-gray-200 dark:border-gray-700"
			ontoggle={(event) => {
				isFieldsOpen = event.currentTarget.open;
			}}
		>
			<Summary class="min-h-12 cursor-pointer py-3 font-medium">All decoded FIT fields</Summary>
			{#if isFieldsOpen && group}
				<Label>
					FIT message group<Select
						value={group[0]}
						onchange={(event: Event & { currentTarget: HTMLSelectElement }) => {
							selectedGroup = event.currentTarget.value;
							page = 0;
						}}
					>
						{#each groups as [key, records] (key)}<Option value={key}>
								{key.replace(/Mesgs$/, '')} ({records.length})
							</Option>{/each}
					</Select>
				</Label>
				<Div class="my-3 flex flex-wrap items-center gap-3">
					<Button
						type="button"
						class="rounded-md border border-gray-300 px-3 dark:border-gray-700"
						disabled={page === 0}
						onclick={() => page--}
					>
						Previous records
					</Button>
					<Button
						type="button"
						class="rounded-md border border-gray-300 px-3 dark:border-gray-700"
						disabled={(page + 1) * pageSize >= rows.length}
						onclick={() => page++}
					>
						Next records
					</Button>
					<Span aria-live="polite" class="text-[14px]">
						{rows.length ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, rows.length)} of
						{rows.length}
					</Span>
				</Div>
				<Pre
					tabindex={0}
					aria-label="Decoded FIT records"
					class="mb-4 max-h-96 max-w-full overflow-auto rounded-md bg-gray-100 p-3 text-[13px] dark:bg-gray-950"
				>
					{JSON.stringify(
						rows.slice(page * pageSize, (page + 1) * pageSize),
						(_, value: unknown) => (typeof value === 'bigint' ? value.toString() : value),
						2
					)}
				</Pre>
			{/if}
		</Details>
	{:else}
		<Button
			type="button"
			class="mb-3 rounded-md border border-gray-300 px-3 dark:border-gray-700"
			disabled={isLoading}
			onclick={() => void load()}
		>
			{isLoading ? 'Reading FIT data...' : 'Load saved FIT data'}
		</Button>
		{#if error}<P role="alert" class="mb-3 text-[14px]">{error}</P>{/if}
	{/if}
</Details>
