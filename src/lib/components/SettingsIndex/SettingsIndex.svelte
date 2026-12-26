<script lang="ts">
	import { A, Div, H1, H2, P, Section } from 'sveltewind/components';
	import {
		Flag,
		Cloud,
		Compass,
		ChevronRight,
		CalendarRange,
		Dumbbell,
		Heart,
		Smartphone
	} from 'sveltewind/icons';
	import { resolve } from '$app/paths';
	const sections = [
		{
			href: '/settings/setup',
			title: 'Guided setup',
			description: 'Walk through your current plan one question at a time.',
			icon: Compass
		},
		{
			href: '/settings/races',
			title: 'My races',
			description: 'Add, switch, duplicate and revisit race plans.',
			icon: Flag
		},
		{
			href: '/settings/account',
			title: 'Account & sync',
			description: 'Sign in, restore progress or stay on this device.',
			icon: Cloud
		},
		{
			href: '/settings/training',
			title: 'Race & training baseline',
			description: 'Race, mileage, climbing and schedule.',

			icon: CalendarRange
		},
		{
			href: '/settings/heart-rate',
			title: 'Heart rate & training load',
			description: 'Resting and maximum heart rate.',

			icon: Heart
		},
		{
			href: '/settings/strength',
			title: 'Strength workout settings',
			description: 'Rounds, weights, reps and timers.',

			icon: Dumbbell
		},
		{
			href: '/settings/device',
			title: 'Device & backup',
			description: 'Install, update and restore your data.',

			icon: Smartphone
		}
	] as const;
</script>

<Section aria-labelledby="settings-index-title" class="mb-10">
	<H1 id="settings-index-title" class="text-[32px] sm:text-[44px]">Settings</H1>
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
					class="flex size-11 shrink-0 items-center justify-center rounded-full bg-gray-950 text-yellow-400 transition group-hover:bg-yellow-400 group-hover:text-gray-950"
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
