<script lang="ts">
	import { A, Div, H1, H2, P, Section } from 'sveltewind/components';
	import { ArrowRight, CalendarRange, Dumbbell, Heart, Smartphone } from 'sveltewind/icons';
	import { resolve } from '$app/paths';
	const sections = [
		{
			href: '/settings/training',
			title: 'Race & training baseline',
			description: 'Race goal, dates, mileage, climbing, and weekly schedule.',
			icon: CalendarRange
		},
		{
			href: '/settings/heart-rate',
			title: 'Heart rate & training load',
			description: 'Resting and maximum heart rate for load calculations.',
			icon: Heart
		},
		{
			href: '/settings/strength',
			title: 'Strength workout settings',
			description: 'Circuit rounds, kettlebell weights, and rest times.',
			icon: Dumbbell
		},
		{
			href: '/settings/device',
			title: 'Device & backup',
			description: 'App installation, updates, backups, and data recovery.',
			icon: Smartphone
		}
	] as const;
</script>

<Section aria-labelledby="settings-index-title" class="mb-10">
	<H1 id="settings-index-title" class="text-[28px] font-semibold">Settings</H1>
	<P class="mt-2 mb-6 text-[15px] text-gray-600 dark:text-gray-400">
		Choose what you want to adjust.
	</P>
	<Div class="grid gap-4 min-[800px]:grid-cols-2">
		{#each sections as section (section.href)}
			<A
				href={resolve(section.href)}
				aria-label={section.title}
				class="group flex min-w-0 items-start gap-4 rounded-lg border border-gray-200 bg-white p-5 hover:border-yellow-500 focus-visible:outline-2 focus-visible:outline-yellow-700 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-yellow-400 dark:focus-visible:outline-yellow-300"
			>
				<section.icon
					size={22}
					strokeWidth={1.5}
					class="mt-1 shrink-0 text-yellow-800 dark:text-yellow-300"
					aria-hidden="true"
				/>
				<Div class="min-w-0 flex-1">
					<H2 class="text-[17px] font-medium">{section.title}</H2><P
						class="mt-2 text-[14px] leading-relaxed text-gray-600 dark:text-gray-400"
					>
						{section.description}
					</P>
				</Div>
				<ArrowRight
					size={18}
					class="mt-1 shrink-0 text-gray-500 group-hover:text-yellow-800 dark:group-hover:text-yellow-300"
					aria-hidden="true"
				/>
			</A>
		{/each}
	</Div>
</Section>
