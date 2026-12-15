import { theme } from 'sveltewind/theme';

// Explicit element defaults keep sveltewind wrappers consistent with the app's design.
export const configureComponentTheme = () => {
	const bases = {
		a: 'touch-manipulation transition-opacity active:opacity-70 [-webkit-tap-highlight-color:transparent] [text-underline-offset:4px]',
		article: '',
		aside: '',
		br: '',
		button:
			'[-webkit-tap-highlight-color:transparent] cursor-pointer touch-manipulation transition-[transform,background-color,opacity] duration-150 enabled:active:scale-[0.97] h-12 min-h-12 [&:disabled]:cursor-default [&:disabled]:opacity-[0.4]',
		caption: '',
		details: '',
		dialog: 'overscroll-contain backdrop:backdrop-blur-sm',
		div: '',
		footer: '',
		form: '',
		h1: 'font-display tracking-normal leading-tight uppercase font-normal m-0',
		h2: 'tracking-[-0.015em] font-semibold text-[19px] leading-[1.3] m-0',
		h3: 'font-semibold text-[14px] max-[720px]:text-[16px] leading-[1.5] m-0',
		header: '',
		input:
			'[-webkit-tap-highlight-color:transparent] box-border w-full max-w-full rounded-xl bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 min-w-0 text-[14px] max-[720px]:text-[16px] h-12 min-h-12 font-normal [outline-offset:2px] px-3 py-[10px] border border-solid border-gray-200 dark:border-gray-700 [&[type=date]]:appearance-none [&[type=date]]:[-webkit-appearance:none] [&[type=date]]:[min-inline-size:0] [&[type=date]]:text-left [&::-webkit-datetime-edit]:min-w-0 [&::-webkit-datetime-edit]:p-0 [&::-webkit-date-and-time-value]:min-w-0 [&::-webkit-date-and-time-value]:text-left [&:focus]:outline-2 [&:focus]:outline-solid [&:focus]:outline-yellow-900 [&:focus]:dark:outline-yellow-300',
		label:
			'flex min-w-0 max-w-full flex-col gap-1.5 font-medium text-[14px] max-[720px]:text-[14px] text-gray-900 dark:text-gray-100',
		li: '',
		main: '',
		nav: '',
		option: '',
		p: 'm-0',
		progress:
			'[appearance:none] w-full h-1 block mt-2 accent-yellow-400 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700 border-0 border-solid border-[color:currentColor] [&::-webkit-progress-bar]:bg-gray-200 [&::-webkit-progress-bar]:dark:bg-gray-700 [&::-webkit-progress-value]:bg-yellow-400 [&::-webkit-progress-value]:dark:bg-yellow-400 [&::-moz-progress-bar]:bg-yellow-400 [&::-moz-progress-bar]:dark:bg-yellow-400',
		section: '',
		select:
			'[-webkit-tap-highlight-color:transparent] [-webkit-appearance:none] appearance-none block w-full min-w-0 rounded-xl bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 text-[14px] max-[720px]:text-[16px] h-12 min-h-12 font-normal leading-6 text-left [outline-offset:2px] pl-3 pr-10 py-[10px] border border-solid border-gray-200 dark:border-gray-700 [&:focus]:outline-2 [&:focus]:outline-solid [&:focus]:outline-yellow-900 [&:focus]:dark:outline-yellow-300',
		small: '',
		span: '',
		strong: 'font-semibold',
		summary: '[-webkit-tap-highlight-color:transparent] cursor-pointer',
		table: '',
		tbody: '',
		td: '',
		textarea:
			'[-webkit-tap-highlight-color:transparent] w-full rounded-xl bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 min-w-0 text-[14px] max-[720px]:text-[16px] font-normal [outline-offset:2px] resize-y px-3 py-[10px] border border-solid border-gray-200 dark:border-gray-700 [&:focus]:outline-2 [&:focus]:outline-solid [&:focus]:outline-yellow-900 [&:focus]:dark:outline-yellow-300',
		th: '',
		thead: '',
		tr: '',
		ul: ''
	};
	for (const [name, classes] of Object.entries(bases)) theme.set.base(name, classes);
	for (const name of ['input', 'select', 'button'])
		theme.set.variant(name, 'small', 'h-9 min-h-9 px-2 py-1 text-[13px]');
};
