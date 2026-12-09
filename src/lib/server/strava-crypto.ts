import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const seal = (value: unknown, secret: string) => {
	const key = Buffer.from(secret, 'base64');
	if (key.length !== 32) throw new Error('Invalid session key.');
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', key, iv);
	const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
};

export const unseal = (value: string, secret: string): unknown => {
	const encrypted = Buffer.from(value, 'base64url');
	const key = Buffer.from(secret, 'base64');
	if (key.length !== 32 || encrypted.length < 29) throw new Error('Invalid session.');
	const decipher = createDecipheriv('aes-256-gcm', key, encrypted.subarray(0, 12));
	decipher.setAuthTag(encrypted.subarray(12, 28));
	return JSON.parse(
		Buffer.concat([decipher.update(encrypted.subarray(28)), decipher.final()]).toString('utf8')
	) as unknown;
};
