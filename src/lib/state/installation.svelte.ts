export type InstallPrompt = Event & {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

// Keep a browser's one-time install offer available while navigating between routes.
export const installation = $state<{ prompt: InstallPrompt | null; isInstalled: boolean }>({
	prompt: null,
	isInstalled: false
});
