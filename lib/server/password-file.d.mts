export const MIN_PASSWORD_LENGTH: number;
export const MAX_PASSWORD_LENGTH: number;

export function hashPassword(password: string): Promise<{ salt: string; hash: string }>;
