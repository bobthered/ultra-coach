<script lang="ts">
	import { A, Details, Div, Label, Option, P, Strong, Summary } from 'sveltewind/components';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import { compareEndurance, enduranceSessions } from '#lib/training/load-history.js';
	import { formatDate, type Entry } from '#lib/training/training.js';
	let { entries, today }: { entries: Record<string, Entry>; today: string } = $props();
	const sessions = $derived(enduranceSessions(entries, today));
	let baselineId = $state('');
	let comparisonId = $state('');
	const firstId = $derived(baselineId || sessions[0]?.[0]);
	const lastId = $derived(comparisonId || sessions.at(-1)?.[0]);
	const first = $derived(firstId ? entries[firstId] : undefined);
	const last = $derived(lastId ? entries[lastId] : undefined);
	const comparison = $derived(
		first && last && firstId !== lastId ? compareEndurance(first, last) : null
	);
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
	const conditions = (entry: Entry) =>
		`${entry.activityMode ?? 'run'} · ${entry.surface ?? 'surface unknown'} · ${entry.miles} mi · ${entry.gain} ft${entry.surface === 'treadmill' ? ` · ${entry.treadmillIncline ?? '?'}% incline` : ''}${entry.packWeightLb === undefined ? '' : ` · ${entry.packWeightLb} lb pack`}`;
</script>

<Details class="mt-5 border-t border-gray-200 pt-2 dark:border-gray-700">
	<Summary class="min-h-12 cursor-pointer py-3 text-[15px] font-medium">
		Check endurance progress
	</Summary>
	<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
		Compare repeat sessions on the same route or treadmill setup. Faster pace at a similar HR, or
		lower HR at the same pace, can indicate improved endurance. Confirm similar weather, terrain,
		and pack weight.
	</P>
	{#if sessions.length < 2}<P class="text-[14px] text-gray-600 dark:text-gray-400">
			Log at least two runs, walks, or rucks with distance, duration, and average HR to compare.
		</P>
	{:else}
		<Div class="grid gap-4 min-[640px]:grid-cols-2">
			<Label>
				Baseline session<Select
					aria-label="Baseline session"
					value={firstId}
					onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
						(baselineId = event.currentTarget.value)}
				>
					{#each sessions as [id, entry] (id)}<Option value={id}>
							{formatDate(entry.date)} · {entry.title}
						</Option>{/each}
				</Select>
			</Label>
			<Label>
				Comparison session<Select
					aria-label="Comparison session"
					value={lastId}
					onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
						(comparisonId = event.currentTarget.value)}
				>
					{#each sessions as [id, entry] (id)}<Option value={id}>
							{formatDate(entry.date)} · {entry.title}
						</Option>{/each}
				</Select>
			</Label>
		</Div>
		{#if first && last}<Div class="mt-3 space-y-1 text-[13px] text-gray-600 dark:text-gray-400">
				<P>Baseline: {conditions(first)}</P><P>Comparison: {conditions(last)}</P>
			</Div>{/if}
		{#if comparison}<Div
				data-testid="endurance-comparison"
				class="mt-4 rounded-md bg-gray-50 p-4 text-[14px] dark:bg-gray-950"
			>
				<P>
					Pace: <Strong>
						{number(comparison.firstPace)} → {number(comparison.lastPace)} min/mi
					</Strong>
				</P><P>
					Speed change: <Strong>
						{comparison.speedChange > 0 ? '+' : ''}{number(comparison.speedChange)}%
					</Strong>
				</P><P>
					Average HR: <Strong>{first?.averageHeartRate} → {last?.averageHeartRate} bpm</Strong> ({comparison.heartRateChange >
					0
						? '+'
						: ''}{comparison.heartRateChange} bpm)
				</P><P class="mt-2 text-gray-600 dark:text-gray-400">
					Observed differences, not an automatic fitness score. Session duration includes any rests
					you logged.
				</P>
			</Div>
		{:else}<P class="mt-3 text-[14px] text-gray-600 dark:text-gray-400">
				Choose two different sessions with the same activity, surface, and pack weight, similar
				distance/ascent, and matching recorded treadmill incline.
			</P>{/if}
	{/if}
	<A
		href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9940993/"
		target="_blank"
		rel="noreferrer"
		class="mt-3 inline-flex min-h-12 items-center text-[13px] text-gray-600 underline dark:text-gray-400"
	>
		Evidence for standardized HR comparisons
	</A>
</Details>
