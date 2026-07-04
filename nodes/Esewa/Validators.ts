export type EsewaEnvironment = 'test' | 'production';

const AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const MERCHANT_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;
const TRANSACTION_UUID_PATTERN = /^[A-Za-z0-9-]+$/;
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

export function validateAmount(value: string, fieldName: string, options: { allowZero?: boolean } = {}): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${fieldName} is required.`);
  }

  if (!AMOUNT_PATTERN.test(value)) {
    throw new Error(`${fieldName} must be a valid decimal amount.`);
  }

  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    throw new Error(`${fieldName} must be numeric.`);
  }

  if (options.allowZero === true) {
    if (numericValue < 0) {
      throw new Error(`${fieldName} must be greater than or equal to zero.`);
    }
    return;
  }

  if (numericValue <= 0) {
    throw new Error(`${fieldName} must be greater than zero.`);
  }
}

export function validateMerchantCode(value: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('Merchant/Product Code is required.');
  }

  if (!MERCHANT_CODE_PATTERN.test(value)) {
    throw new Error('Merchant/Product Code can only contain letters, numbers, underscores, and hyphens.');
  }
}

export function validateTransactionUuid(value: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('transaction_uuid is required.');
  }

  if (!TRANSACTION_UUID_PATTERN.test(value)) {
    throw new Error('transaction_uuid may contain only alphanumeric characters and hyphens.');
  }
}

export function validateUrl(value: string, fieldName: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${fieldName} is required.`);
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(value);
  } catch {
    throw new Error(`${fieldName} must be a valid HTTP or HTTPS URL.`);
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error(`${fieldName} must use HTTP or HTTPS.`);
  }
}

export function validateSignature(value: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('Signature is required.');
  }

  if (!BASE64_PATTERN.test(value)) {
    throw new Error('Signature must be valid base64.');
  }
}

export function validateBase64(value: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('Encoded response is required.');
  }

  const normalized = normalizeBase64(value);

  if (!BASE64_PATTERN.test(normalized)) {
    throw new Error('Encoded response must be valid base64.');
  }
}

export function normalizeBase64(value: string): string {
  return value.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
}