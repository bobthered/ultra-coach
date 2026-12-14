<script lang="ts">
	import { Button, Div, H1, Input, P, Section } from 'sveltewind/components';
	import { ArrowDownToLine, ArrowUpFromLine } from 'sveltewind/icons';
	let {
		isOfflineReady,
		isInstalled,
		isInstallAvailable,
		isChecking,
		updateMessage,
		unreadableData,
		onCheck,
		onInstall,
		onExport,
		onImport,
		onRecoveryDownload,
		onClearUnreadable
	}: {
		isOfflineReady: boolean;
		isInstalled: boolean;
		isInstallAvailable: boolean;
		isChecking: boolean;
		updateMessage: string;
		unreadableData: string;
		onCheck: () => void;
		onInstall: () => void;
		onExport: () => void;
		onImport: (event: Event) => void;
		onRecoveryDownload: () => void;
		onClearUnreadable: () => void;
	} = $props();
	let fileInput = $state<HTMLInputElement | null>(null);
</script>

<Section
	class="device-panel mb-5 max-w-3xl rounded-[22px] border border-gray-200 bg-white p-5 text-[15px] dark:border-gray-700 dark:bg-gray-900 [&_h1]:mb-4 [&_p]:max-w-180 [&_p]:text-gray-600 [&_p]:dark:text-gray-400"
	aria-labelledby="device-title"
>
	<Div>
		<H1 id="device-title" class="text-[24px]">Device & backup</H1>
		{#if updateMessage}<P
				role="status"
				class="mt-2 text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
			>
				{updateMessage}
			</P>{/if}
		<P>
			{isOfflineReady
				? 'App cached for offline use.'
				: 'Connect to the internet to prepare the app for offline use.'} Clearing site data deletes your
			local logs. Export a backup before changing devices. Original FIT files stay on this device.
		</P>
		{#if !isInstalled && !isInstallAvailable}<P class="install-hint mt-3">
				On iPhone, tap Share → Add to Home Screen. Other browsers offer installation in their menu.
			</P>{/if}
	</Div>
	<Div class="backup-actions mt-6 grid gap-2 sm:grid-cols-2">
		<Button
			type="button"
			class="rounded-xl border border-gray-200 bg-white px-3 text-[12px] max-[720px]:text-[14px] dark:border-gray-700 dark:bg-gray-900"
			disabled={isChecking}
			onclick={onCheck}
		>
			{isChecking ? 'Checking updates…' : 'Check for updates'}
		</Button>
		{#if isInstallAvailable && !isInstalled}<Button
				type="button"
				class="button-primary inline-flex items-center justify-center gap-2 rounded-xl border border-solid border-[color:transparent] bg-yellow-400 px-4 py-[10px] text-[13px] leading-[20px] font-medium whitespace-nowrap text-gray-950 [transition:background_150ms_ease-out] max-[720px]:text-[15px] dark:bg-yellow-400 [&:hover]:bg-yellow-300"
				onclick={onInstall}
			>
				Install app
			</Button>{/if}<Button
			type="button"
			class="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-100 px-3 text-[15px] font-semibold hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
			onclick={onExport}
		>
			<ArrowDownToLine size={16} />Export backup
		</Button><Button
			type="button"
			class="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-100 px-3 text-[15px] font-semibold hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
			onclick={() => fileInput?.click()}
		>
			<ArrowUpFromLine size={16} />Import backup
		</Button><Input
			class="visually-hidden absolute h-[1px] w-[1px] overflow-hidden p-0 whitespace-nowrap [clip-path:inset(50%)]"
			type="file"
			accept="application/json,.json"
			bind:element={fileInput}
			onchange={onImport}
			aria-label="Import training backup"
		/>{#if unreadableData}<Button
				type="button"
				class="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-100 px-3 text-[15px] font-semibold hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
				onclick={onRecoveryDownload}
			>
				Download unreadable data
			</Button><Button
				type="button"
				class="action-link inline-flex items-center justify-start gap-2 border-0 border-solid border-[color:currentColor] bg-transparent px-0 py-2 text-[12px] leading-[20px] font-medium text-gray-900 max-[720px]:text-[14px] dark:text-gray-100 [&:hover]:text-yellow-900 [&:hover]:underline [&:hover]:[text-underline-offset:4px] [&:hover]:dark:text-yellow-300"
				onclick={onClearUnreadable}
			>
				Clear unreadable data
			</Button>{/if}
	</Div>
</Section>
