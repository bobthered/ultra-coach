export type FitSource = {
	format: 'fit';
	checksum: string;
	activityId: string;
	startedAt: string;
	fileName: string;
};

export const isFitSource = (value: unknown): value is FitSource => {
	if (!value || typeof value !== 'object') return false;
	const source = value as FitSource;
	return (
		source.format === 'fit' &&
		typeof source.checksum === 'string' &&
		/^[a-f0-9]{64}$/.test(source.checksum) &&
		typeof source.activityId === 'string' &&
		source.activityId.startsWith('fit:') &&
		source.activityId.length <= 200 &&
		typeof source.startedAt === 'string' &&
		/^\d{4}-\d{2}-\d{2}T/.test(source.startedAt) &&
		Number.isFinite(Date.parse(source.startedAt)) &&
		typeof source.fileName === 'string' &&
		source.fileName.length > 0 &&
		source.fileName.length <= 255
	);
};
