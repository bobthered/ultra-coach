<script lang="ts">
	import { A, Div, H1, H2, P, Section } from 'sveltewind/components';
	import { ChevronRight, CalendarRange, Dumbbell, Heart, Smartphone } from 'sveltewind/icons';
	import { resolve } from '$app/paths';
	const sections = [
		{
			href: '/settings/training',
			title: 'Race & training baseline',
			description: 'Race, mileage, climbing and schedule.',
			color: 'bg-yellow-400 text-gray-950',
			icon: CalendarRange
		},
		{
			href: '/settings/heart-rate',
			title: 'Heart rate & training load',
			description: 'Resting and maximum heart rate.',
			color: 'bg-rose-500 text-white',
			icon: Heart
		},
		{
			href: '/settings/strength',
			title: 'Strength workout settings',
			description: 'Rounds, weights and rest timers.',
			color: 'bg-violet-600 text-white',
			icon: Dumbbell
		},
		{
			href: '/settings/device',
			title: 'Device & backup',
			description: 'Install, update and restore your data.',
			color: 'bg-teal-600 text-white',
			icon: Smartphone
		}
	] as const;
</script>

<Section aria-labelledby="settings-index-title" class="mb-10">
	<H1 id="settings-index-title" class="text-[32px] font-bold">Settings</H1>
	<Div
		class="mt-5 max-w-3xl divide-y divide-gray-100 overflow-hidden rounded-[22px] bg-white px-4 ring-1 ring-gray-900/5 dark:divide-gray-800 dark:bg-gray-900 dark:ring-white/5"
	>
		{#each sections as section (section.href)}
			<A
				href={resolve(section.href)}
				aria-label={section.title}
				class="group -mx-4 flex items-center gap-3 px-4 py-5 hover:bg-gray-50 dark:hover:bg-gray-800"
			>
				<Div
					class={`flex size-10 shrink-0 items-center justify-center rounded-xl ${section.color}`}
				>
					<section.icon size={22} aria-hidden="true" />
				</Div>
				<Div class="min-w-0 flex-1">
					<H2 class="text-[16px] font-semibold">{section.title}</H2><P
						class="mt-1 text-[14px] leading-snug text-gray-600 dark:text-gray-400"
					>
						{section.description}
					</P>
				</Div>
				<ChevronRight
					size={18}
					class="mt-1 shrink-0 text-gray-500 group-hover:text-yellow-800 dark:group-hover:text-yellow-300"
					aria-hidden="true"
				/>
			</A>
		{/each}
	</Div>
</Section>
