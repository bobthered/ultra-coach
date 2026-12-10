import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommendedTypeChecked,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: {
			parserOptions: { projectService: true },
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		files: ['src/**/*.svelte'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: 'SvelteStyleElement',
					message: 'Use Tailwind classes instead of component style blocks.'
				},
				{
					selector: 'SvelteAttribute[key.name="style"], SvelteStyleDirective',
					message: 'Use Tailwind classes instead of inline styles.'
				}
			]
		}
	},
	{
		files: ['src/**/*.svelte'],
		ignores: ['src/lib/components/{Link,Meta,Title}/*.svelte'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: 'SvelteElement[kind="html"]',
					message:
						'Use a sveltewind component or an approved local primitive for every HTML element.'
				},
				{
					selector: 'SvelteStyleElement',
					message: 'Use Tailwind classes instead of component style blocks.'
				},
				{
					selector: 'SvelteAttribute[key.name="style"], SvelteStyleDirective',
					message: 'Use Tailwind classes instead of inline styles.'
				}
			]
		}
	},
	{
		// ESLint's project resolver needs a relative path to SvelteKit 3's worker config.
		files: ['src/service-worker/**/*.ts'],
		languageOptions: {
			parserOptions: {
				projectService: false,
				project: './src/service-worker/tsconfig.eslint.json',
				tsconfigRootDir: import.meta.dirname
			}
		}
	},
	{
		// Override or add rule settings here, such as:
		// 'svelte/button-has-type': 'error'
		rules: {}
	},
	{
		...ts.configs.disableTypeChecked,
		files: ['scripts/**/*.mjs'],
		languageOptions: { parserOptions: { projectService: false } }
	}
);
