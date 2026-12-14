export const MIN_PASSWORD_LENGTH: number;
export const MAX_PASSWORD_LENGTH: number;
export function authFilePath(): string;
export function hashPassword(password: string): Promise<{ salt: string; hash: string }>;
export function savePasswords(passwords: Partial<Record<"samu" | "sansu", string>>): Promise<void>;
