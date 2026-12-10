<script lang="ts">
	import {
		A,
		Details,
		Div,
		H2,
		Li,
		P,
		Section,
		Small,
		Span,
		Strong,
		Summary,
		Ul
	} from 'sveltewind/components';
	import { suggestTraining, recommendationSources, type Profile } from '#lib/training/training.js';
	let { profile }: { profile: Profile } = $props();
	const suggestion = $derived(suggestTraining(profile));
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<Section
	class="plan-recommendation mx-0 mt-0 mb-6 rounded-lg border-t border-r border-b border-l-[3px] border-solid border-t-gray-200 border-r-gray-200 border-b-gray-200 border-l-yellow-400 bg-white p-6 max-[720px]:p-5 dark:border-t-gray-700 dark:border-r-gray-700 dark:border-b-gray-700 dark:border-l-yellow-400 dark:bg-gray-900 max-[720px]:[&_.section-heading]:flex-col max-[720px]:[&_.section-heading]:items-start [&_>_p]:mt-4 [&_>_p]:text-[12px] [&_>_p]:leading-[1.8] [&_>_p]:text-gray-600 [&_>_p]:max-[720px]:text-[14px] [&_>_p]:dark:text-gray-400 [&_details]:mt-4 [&_details]:text-[12px] [&_details]:leading-[1.8] [&_details]:text-gray-600 [&_details]:max-[720px]:text-[14px] [&_details]:dark:text-gray-400 [&_details_li]:mt-3 [&_details_ul]:pl-5"
	aria-label="Training recommendation"
>
	<Div class="section-heading mb-6 flex items-center justify-between gap-4 [&_.small-label]:mb-1">
		<Div>
			<Span
				class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
			>
				A reason for the numbers
			</Span>
			<H2>Suggested training load</H2>
		</Div>
		<Span
			class="small-label mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
		>
			{profile.targetMode === 'suggested'
				? 'Used to build your plan'
				: 'Reference · manual targets selected'}
		</Span>
	</Div>
	{#if suggestion}
		<Div
			class="recommendation-stats grid grid-cols-3 gap-6 max-[720px]:grid-cols-1 max-[720px]:gap-5 [&_p]:mt-2 [&_p]:text-[11px] [&_p]:text-gray-600 [&_p]:max-[720px]:text-[13px] [&_p]:dark:text-gray-400 [&_small]:text-[11px] [&_small]:font-normal [&_small]:text-gray-600 [&_small]:max-[720px]:text-[13px] [&_small]:dark:text-gray-400 [&_span]:text-[12px] [&_span]:text-gray-600 [&_span]:max-[720px]:text-[14px] [&_span]:dark:text-gray-400 [&_strong]:mt-2 [&_strong]:block [&_strong]:text-[26px] [&_strong]:font-medium [&_strong]:tabular-nums"
		>
			<Div>
				<Span>Goal reference</Span><Strong>
					{number(suggestion.referenceMiles)}
					<Small>mi/week</Small>
				</Strong>
				<P>Published-plan-informed starting point</P>
			</Div>
			<Div>
				<Span>Buildable peak suggestion</Span><Strong>
					{number(suggestion.peakMiles)}
					<Small>mi/week</Small>
				</Strong>
				<P>About {number(suggestion.peakRunHours)} run/hike hours at your entered pace</P>
			</Div>
			<Div>
				<Span>Recommended strength</Span><Strong>
					{suggestion.mainStrengthDays}
					<Small>main sessions/week</Small>
				</Strong>
				<P>
					Your selection: {Math.min(2, profile.strengthDays)} main + {suggestion.supportDays} light support
					days
				</P>
			</Div>
		</Div>
		<P>
			Suggested peak climbing: <Strong>{number(suggestion.peakGain)} ft/week</Strong>.
			Course-density reference: {number(suggestion.referenceGain)} ft/week. {suggestion.weeksAtReference}
			build weeks come within 10% of the mileage reference.
		</P>
		{#if suggestion.mileageGap > 0 || suggestion.gainGap > 0}<P
				class="recommendation-gap bg-yellow-50 px-4 py-3 dark:bg-yellow-950 [&_strong]:mb-1 [&_strong]:block [&_strong]:text-gray-900 [&_strong]:dark:text-gray-100"
			>
				<Strong>A gap to review</Strong> Your current baseline, time budget, and build length leave {number(
					suggestion.mileageGap
				)} mi/week and {number(suggestion.gainGap)} ft/week below the goal references. The plan will not
				force a jump to close that gap. Review more preparation time, complete training history, or the
				goal itself.
			</P>{/if}
		<P class="form-hint text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
			These are transparent planning suggestions, not a validated readiness score. The 60/80-mile
			choices for 100-mile goals, time conversion, and elevation formula are app heuristics informed
			by examples—not a scientific prescription. More training days do not automatically increase
			total load.
		</P>
		{#if profile.raceMiles >= 75 && profile.raceMiles <= 110}<P>
				Consistency check: {suggestion.specificHoursWeeks}/6 weeks in the pre-taper block are
				estimated at 9+ running hours. CTS uses six sustained weeks as a coaching reference; this
				estimate is not a finishing or safety test.
			</P>{/if}
		<Details>
			<Summary>Why this suggestion?</Summary>
			<Ul>
				{#each suggestion.reasons as reason (reason)}<Li>{reason}</Li>{/each}
			</Ul>
			<P>
				Published plans differ widely: the finish-focused example peaks at 58 miles; the
				intermediate/advanced example gives a 50–110-mile peak-week range. We are not reproducing
				either plan or claiming their outcomes for this generator.
			</P>
			<Ul>
				{#each recommendationSources as source (source.url)}<Li>
						<A href={source.url} target="_blank" rel="external noreferrer">{source.title}</A>
					</Li>{/each}
			</Ul>
		</Details>
	{:else}<P>
			Enter valid dates, a recent training baseline, and available time to calculate a suggestion.
			The app cannot fit a running template below five miles/week.
		</P>{/if}
</Section>
