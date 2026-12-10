// Keep chart bands, swatches, and status labels on the same categorical palette.
export const categoryColors = {
	decreasing: {
		band: 'fill-yellow-200 dark:fill-yellow-900/80',
		swatch: 'border-yellow-500 bg-yellow-200 dark:border-yellow-500 dark:bg-yellow-900',
		badge:
			'border-yellow-300 bg-yellow-50 text-yellow-950 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-100'
	},
	resuming: {
		band: 'fill-blue-200 dark:fill-blue-900/80',
		swatch: 'border-blue-600 bg-blue-200 dark:border-blue-300 dark:bg-blue-900',
		badge:
			'border-blue-600 bg-blue-100 text-blue-950 dark:border-blue-300 dark:bg-blue-900 dark:text-blue-100'
	},
	maintaining: {
		band: 'fill-violet-200 dark:fill-violet-900/80',
		swatch: 'border-violet-500 bg-violet-200 dark:border-violet-400 dark:bg-violet-900',
		badge:
			'border-violet-400 bg-violet-100 text-violet-950 dark:border-violet-400 dark:bg-violet-900 dark:text-violet-100'
	},
	optimized: {
		band: 'fill-green-200 dark:fill-green-900/85 stroke-green-600 dark:stroke-green-300',
		swatch: 'border-green-500 bg-green-200 dark:border-green-400 dark:bg-green-900',
		badge:
			'border-green-600 bg-green-100 text-green-950 dark:border-green-300 dark:bg-green-900 dark:text-green-100'
	},
	excessive: {
		band: 'fill-red-200 dark:fill-red-900/80',
		swatch: 'border-red-500 bg-red-200 dark:border-red-400 dark:bg-red-900',
		badge:
			'border-red-300 bg-red-50 text-red-950 dark:border-red-700 dark:bg-red-950 dark:text-red-100'
	}
};
