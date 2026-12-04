export function sanitizePhone(value: string): string {
  return value.replace(/[^0-9()\-\s]/g, '');
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/[^0-9]/g, '');
  return digits.length >= 10 && digits.length <= 11;
}

export function isFutureDate(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date().toISOString().slice(0, 10);
  return dateStr > today;
}

export function sanitizePeso(value: string): string {
  const sanitized = value.replace(/[^0-9.,]/g, '');
  return sanitized.replace(/,/g, '.');
}

export function isValidPeso(value: string): boolean {
  if (!value) return false;
  const num = Number(value);
  return !isNaN(num) && num > 0;
}
