import fs from 'node:fs';
import path from 'node:path';
import type { Adapter } from '@sveltejs/kit';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// The Vercel adapter links each API route to a generated function directory.
// Windows without symlink privileges supports directory junctions instead.
const deploymentAdapter = (): Adapter => {
	const vercel = adapter();
	if (process.platform !== 'win32') return vercel;
	return {
		...vercel,
		adapt: async (builder) => {
			const root = path.resolve('.vercel/output/functions') + path.sep;
			const symlink = fs.symlinkSync;
			fs.symlinkSync = (target, link, type) => {
				try {
					symlink(target, link, type);
				} catch (error) {
					if (
						!(error instanceof Error && 'code' in error && error.code === 'EPERM') ||
						typeof target !== 'string' ||
						typeof link !== 'string' ||
						type
					)
						throw error;
					const destination = path.resolve(link);
					const source = path.resolve(path.dirname(destination), target);
					if (
						![source, destination].every(
							(name) => name.startsWith(root) && name.endsWith('.func')
						) ||
						!fs.statSync(source).isDirectory()
					)
						throw error;
					symlink(source, destination, 'junction');
				}
			};
			try {
				await vercel.adapt(builder);
			} finally {
				fs.symlinkSync = symlink;
			}
		}
	};
};

export default defineConfig(({ mode }) => ({
	plugins: [
		tailwindcss(),
		sveltekit({
			serviceWorker: { register: false },
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
				experimental: { async: true }
			},
			// Preview mode builds the production app without deployment packaging.
			adapter: mode === 'preview' ? undefined : deploymentAdapter()
		})
	]
}));
