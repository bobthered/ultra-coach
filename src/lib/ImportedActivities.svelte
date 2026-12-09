<script lang="ts">
	import { Button } from 'sveltewind/components';
	import { formatDate, type ImportedActivity } from './training.js';
	let { activities }: { activities: ImportedActivity[] } = $props();
	let visibleCount = $state(30);
	const recent = $derived([...activities].sort((a, b) => b.date.localeCompare(a.date)));
</script>

{#if recent.length}
	<section class="imported-journal" aria-labelledby="imported-title">
		<div class="section-heading">
			<h2 id="imported-title">Activities from Strava</h2>
			<span class="small-label">{recent.length} records · local copy</span>
		</div>
		{#each recent.slice(0, visibleCount) as activity (activity.id)}<article class="journal-entry">
				<div class="journal-date">
					{formatDate(activity.date)}<span>{activity.minutes} min · {activity.kind}</span>
				</div>
				<div>
					<h3>{activity.title}</h3>
					<p class="journal-totals">
						{activity.miles} mi · {activity.gain.toLocaleString()} ft gain
					</p>
					<p class="form-hint">RPE and workout intent were not inferred</p>
				</div>
				<a
					class="inline-link"
					href={`https://www.strava.com/activities/${activity.id.slice(7)}`}
					target="_blank"
					rel="noreferrer"
				>
					View on Strava
				</a>
			</article>{/each}
		{#if recent.length > visibleCount}<Button
				type="button"
				class="button-secondary"
				onclick={() => {
					visibleCount += 30;
				}}
			>
				Show more activities
			</Button>{/if}
	</section>
{/if}
