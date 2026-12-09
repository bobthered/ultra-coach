<script lang="ts">
	import { suggestTraining, recommendationSources, type Profile } from './training.js';
	let { profile }: { profile: Profile } = $props();
	const suggestion = $derived(suggestTraining(profile));
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<section class="plan-recommendation" aria-label="Training recommendation">
	<div class="section-heading">
		<div>
			<span class="small-label">A reason for the numbers</span>
			<h2>Suggested training load</h2>
		</div>
		<span class="small-label">
			{profile.targetMode === 'suggested'
				? 'Used to build your plan'
				: 'Reference · manual targets selected'}
		</span>
	</div>
	{#if suggestion}
		<div class="recommendation-stats">
			<div>
				<span>Goal reference</span><strong>
					{number(suggestion.referenceMiles)} <small>mi/week</small>
				</strong>
				<p>Published-plan-informed starting point</p>
			</div>
			<div>
				<span>Buildable peak suggestion</span><strong>
					{number(suggestion.peakMiles)} <small>mi/week</small>
				</strong>
				<p>About {number(suggestion.peakRunHours)} run/hike hours at your entered pace</p>
			</div>
			<div>
				<span>Recommended strength</span><strong>
					{suggestion.mainStrengthDays} <small>main sessions/week</small>
				</strong>
				<p>
					Your selection: {Math.min(2, profile.strengthDays)} main + {suggestion.supportDays} light support
					days
				</p>
			</div>
		</div>
		<p>
			Suggested peak climbing: <strong>{number(suggestion.peakGain)} ft/week</strong>.
			Course-density reference: {number(suggestion.referenceGain)} ft/week. {suggestion.weeksAtReference}
			build weeks come within 10% of the mileage reference.
		</p>
		{#if suggestion.mileageGap > 0 || suggestion.gainGap > 0}<p class="recommendation-gap">
				<strong>A gap to review</strong> Your current baseline, time budget, and build length leave {number(
					suggestion.mileageGap
				)} mi/week and {number(suggestion.gainGap)} ft/week below the goal references. The plan will not
				force a jump to close that gap. Review more preparation time, complete training history, or the
				goal itself.
			</p>{/if}
		<p class="form-hint">
			These are transparent planning suggestions, not a validated readiness score. The 60/80-mile
			choices for 100-mile goals, time conversion, and elevation formula are app heuristics informed
			by examples—not a scientific prescription. More training days do not automatically increase
			total load.
		</p>
		{#if profile.raceMiles >= 75 && profile.raceMiles <= 110}<p>
				Consistency check: {suggestion.specificHoursWeeks}/6 weeks in the pre-taper block are
				estimated at 9+ running hours. CTS uses six sustained weeks as a coaching reference; this
				estimate is not a finishing or safety test.
			</p>{/if}
		<details>
			<summary>Why this suggestion?</summary>
			<ul>
				{#each suggestion.reasons as reason (reason)}<li>{reason}</li>{/each}
			</ul>
			<p>
				Published plans differ widely: the finish-focused example peaks at 58 miles; the
				intermediate/advanced example gives a 50–110-mile peak-week range. We are not reproducing
				either plan or claiming their outcomes for this generator.
			</p>
			<ul>
				{#each recommendationSources as source (source.url)}<li>
						<a href={source.url} target="_blank" rel="external noreferrer">{source.title}</a>
					</li>{/each}
			</ul>
		</details>
	{:else}<p>
			Enter valid dates, a recent training baseline, and available time to calculate a suggestion.
			The app cannot fit a running template below five miles/week.
		</p>{/if}
</section>
