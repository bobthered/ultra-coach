<script lang="ts">
	import {
		A,
		Button,
		Div,
		Form,
		H1,
		H2,
		Input,
		Label,
		P,
		Section,
		Strong
	} from 'sveltewind/components';
	import { Cloud, Smartphone } from 'sveltewind/icons';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import { account, connectDevice, disconnect, signIn, sync } from '#lib/state/account.svelte.js';
	import { parseBackup, type TrainingData } from '#lib/training/training.js';
	let {
		data,
		isBlocked,
		isOnboarding = false
	}: { data: TrainingData; isBlocked: boolean; isOnboarding?: boolean } = $props();
	let action = $state<'login' | 'register'>(untrack(() => (isOnboarding ? 'register' : 'login')));
	let email = $state('');
	let password = $state('');
	const isStarting = untrack(() => isOnboarding);
	const connect = async (source: 'cloud' | 'device') => {
		await connectDevice(source, data);
		if (
			isStarting &&
			account.link &&
			account.link.id === account.cloud?.user?.id &&
			!account.error &&
			!account.isConflict
		)
			await goto(resolve(data.profile.isConfirmed ? '/' : '/settings/setup'));
	};
	const remote = $derived(account.cloud?.payload ? parseBackup(account.cloud.payload) : null);
	const isLinked = $derived(!!account.link && account.cloud?.user?.id === account.link.id);
	const summary = (value: TrainingData) =>
		1 +
		(value.otherRaces?.length ?? 0) +
		' plan(s) · ' +
		Object.keys(value.entries).length +
		' journal entries';
	const primary = 'rounded-full bg-yellow-400 px-5 font-semibold text-gray-950 disabled:opacity-50';
	const secondary =
		'rounded-full bg-gray-100 px-5 font-semibold dark:bg-gray-800 disabled:opacity-50';
</script>

<Section class="max-w-2xl space-y-4">
	<H1 class="font-display text-4xl uppercase">Account & sync</H1>
	<Div class="space-y-3 rounded-[24px] bg-gray-950 bg-[url(/contours.svg)] bg-cover p-5 text-white">
		<Div class="flex items-center gap-2 text-sm font-semibold text-yellow-400">
			{#if account.link}<Cloud size={20} />Account backup{:else}<Smartphone size={20} />Device only{/if}
		</Div>
		{#if isStarting}<H2 class="text-xl font-bold">Save your training online</H2>{:else}<H2
				class="text-xl font-bold wrap-anywhere"
			>
				{data.profile.raceName}
			</H2>
			<P>{summary(data)}</P>{/if}
		<P class="text-sm text-gray-300">
			Plans, logs, heart rates, routines and saved guide progress stay on this device. Sync also
			saves them to your account. Original FIT files stay local.
		</P>
	</Div>
	<Div class="space-y-4 rounded-[24px] bg-white p-5 dark:bg-gray-900">
		{#if account.error}<P role="alert" class="text-red-800 dark:text-red-300">
				{account.error}
			</P>{/if}
		{#if !account.cloud}
			<P role="status">
				{account.isBusy
					? 'Checking account availability…'
					: 'Offline. You can keep training locally.'}
			</P>
		{:else if !account.cloud.enabled}
			<H2 class="font-bold">Local training is ready</H2>
			<P>
				Online accounts will be available when the server is connected to MongoDB Atlas. You can
				export a backup now and move your data online later.
			</P>
		{:else if !account.cloud.user}
			<ChoiceTabs
				label="Account"
				bind:value={action}
				options={[
					{ value: 'login', title: 'Sign in' },
					{ value: 'register', title: 'Create account' }
				]}
			/>
			<Form
				class="space-y-4"
				onsubmit={(event) => {
					event.preventDefault();
					void signIn(email, password, action === 'register').then(async () => {
						if (account.cloud?.user) password = '';
						if (
							isStarting &&
							account.cloud?.user &&
							!account.cloud.payload &&
							!account.link &&
							!isBlocked
						)
							await connect('device');
					});
				}}
			>
				<Label>Email<Input type="email" autocomplete="email" required bind:value={email} /></Label>
				<Label>
					Password<Input
						type="password"
						autocomplete={action === 'register' ? 'new-password' : 'current-password'}
						required
						minlength={12}
						maxlength={128}
						bind:value={password}
					/>
				</Label>
				{#if action === 'register'}<P class="text-sm">
						Use at least 12 characters. Save your password. Email recovery is not configured.
					</P>{/if}
				<Button type="submit" disabled={account.isBusy} class={primary}>
					{action === 'register' ? 'Create account' : 'Sign in'}
				</Button>
			</Form>
		{:else}
			<H2 class="font-bold wrap-anywhere">{account.cloud.user.email}</H2>
			{#if remote}<P>Account · {summary(remote)}</P>
				<P class="text-sm wrap-anywhere">
					{remote.profile.raceName} · {account.cloud.updatedAt
						? new Date(account.cloud.updatedAt).toLocaleString()
						: ''}
				</P>{/if}
			{#if account.isConflict || !isLinked}
				<Strong class="block">
					{account.isConflict
						? 'Two copies have changed. Choose which to keep.'
						: 'Choose how to start syncing'}
				</Strong>
				<P class="text-sm">
					The selected copy becomes the source for all devices. Copies are not merged. Export a
					backup first to keep a separate copy.
				</P>
				{#if isBlocked}<P role="alert">
						Resolve the storage warning before changing accounts.
					</P>{:else}
					<Div class="flex flex-wrap gap-2">
						{#if remote}<Button
								class={primary}
								disabled={account.isBusy}
								onclick={() => connect('cloud')}
							>
								Use account copy
							</Button>{/if}
						<Button
							class={remote ? secondary : primary}
							disabled={account.isBusy}
							onclick={() => connect('device')}
						>
							{remote
								? 'Use device copy'
								: isStarting
									? 'Continue to race setup'
									: 'Back up this device'}
						</Button>
					</Div>{/if}
			{:else}
				<P role="status">
					{account.isBusy
						? 'Syncing…'
						: account.link?.isDirty
							? 'Local changes pending'
							: account.error
								? 'Sync paused'
								: 'Up to date'}
				</P>
			{/if}
		{/if}
		<Div class="flex flex-wrap gap-2">
			<Button type="button" class={secondary} disabled={account.isBusy} onclick={sync}>
				{account.link ? 'Sync now' : 'Refresh'}
			</Button>
			{#if account.cloud?.user || account.link}<Button
					type="button"
					class={secondary}
					disabled={account.isBusy}
					onclick={disconnect}
				>
					{account.cloud?.user ? 'Sign out & keep on device' : 'Switch to device only'}
				</Button>{/if}
		</Div>
	</Div>
	{#if isStarting && !account.link && !account.cloud?.user}
		<A
			class="flex min-h-12 items-center justify-center rounded-full bg-yellow-400 font-semibold text-gray-950"
			href={resolve('/settings/setup')}
		>
			Use a local account
		</A>
	{/if}
	<A
		class="inline-flex min-h-12 items-center px-2 font-semibold underline"
		href={resolve('/settings/device')}
	>
		Device & backup
	</A>
</Section>
