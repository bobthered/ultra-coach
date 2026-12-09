import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

export default defineConfig({
	testDir: '.',
	fullyParallel: false,
	workers: 1,
	timeout: 45000,
	use: {
		baseURL: 'http://127.0.0.1:5189',
		viewport: { width: 1440, height: 1000 },
		launchOptions: { channel: 'chrome' }
	},
	webServer: {
		command:
			'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5189 --strictPort --bypass-lock',
		cwd: fileURLToPath(new URL('..', import.meta.url)),
		url: 'http://127.0.0.1:5189',
		reuseExistingServer: false,
		timeout: 45000
	}
});
