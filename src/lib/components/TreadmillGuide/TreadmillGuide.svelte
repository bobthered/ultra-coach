<script lang="ts">
	import { A, Details, P, Strong, Summary } from 'sveltewind/components';
	import { resolve } from '$app/paths';
	import type { Profile } from '#lib/training/training.js';
	let { profile }: { profile: Profile } = $props();
</script>

<Details
	class="mb-6 rounded-[22px] border border-gray-200 bg-white p-5 text-[13px] text-gray-600 max-[720px]:text-[15px] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400 [&_p]:mt-3 [&_p]:leading-relaxed"
>
	<Summary class="font-medium text-gray-900 dark:text-gray-100">
		Winter weekdays · {profile.weekdayRunMode === 'treadmill' ? 'treadmill setup' : 'outdoor setup'}
	</Summary>
	<P>
		<Strong>Treadmill miles count toward your running total.</Strong> Match the prescribed effort and
		duration rather than forcing outdoor pace. Use cooling and fluids indoors. There is no automatic 1%
		incline rule in this plan.
	</P>
	<P>
		Weekday treadmill mode keeps the same mileage, recovery weeks, and strength work. Sessions show
		an estimated average incline for their ascent target, capped at your machine’s entered limit.
		Easy days can stay level. Incline estimates assume belt distance and distance-weighted grade;
		log actual work rather than planned gain.
	</P>
	<P>
		<Strong>Climbing does not replace descending.</Strong> When conditions permit, use weekend runs for
		race-like footing, hiking, and gradually introduced descents. Keep the controlled step-downs and split
		squats in your kettlebell sessions; they supplement rather than replace downhill running. If trails
		are icy or unavailable, keep the run easy indoors and record the specificity gap rather than cramming
		descents later.
	</P>
	<P>
		<A class="underline" href={resolve('/settings/training')}>
			Change weekday surface and maximum incline
		</A>. Settings apply year-round until you change them; the app does not infer weather or machine
		capabilities.
	</P>
	<P>
		Evidence: <A
			class="underline"
			href="https://cris.maastrichtuniversity.nl/en/publications/a-systematic-review-and-meta-analysis-of-crossover-studies-compar/"
			target="_blank"
			rel="noreferrer"
		>
			treadmill/overground systematic review
		</A>; <A
			class="underline"
			href="https://pubmed.ncbi.nlm.nih.gov/39405022/"
			target="_blank"
			rel="noreferrer"
		>
			ultramarathon muscle-damage review
		</A>. The exact incline prescription is an app heuristic, not a validated hundred-mile protocol.
	</P>
</Details>
