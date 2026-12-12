const openFitFiles = (): Promise<IDBDatabase> =>
	new Promise((resolve, reject) => {
		const request = indexedDB.open('ultra-coach-fit', 1);
		request.onupgradeneeded = () => request.result.createObjectStore('files');
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error('FIT storage is unavailable.'));
	});

export const storeFitFile = async (checksum: string, bytes: Uint8Array) => {
	const database = await openFitFiles();
	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction('files', 'readwrite');
			transaction.oncomplete = () => resolve();
			transaction.onabort = () =>
				reject(transaction.error ?? new Error('Could not save the FIT file on this device.'));
			transaction.objectStore('files').put(bytes, checksum);
		});
	} finally {
		database.close();
	}
};

export const readFitFile = async (checksum: string): Promise<Uint8Array | undefined> => {
	const database = await openFitFiles();
	try {
		return await new Promise((resolve, reject) => {
			const request = database.transaction('files').objectStore('files').get(checksum);
			request.onsuccess = () => {
				const value: unknown = request.result;
				resolve(value instanceof Uint8Array ? value : undefined);
			};
			request.onerror = () =>
				reject(request.error ?? new Error('Could not read the saved FIT file.'));
		});
	} finally {
		database.close();
	}
};
