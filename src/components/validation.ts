import { toE164 } from '../engine/analytics';

export const isValidPhone = (value: string): boolean => /^\+48[1-9]\d{8}$/.test(toE164(value));

export const isValidEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
