import crypto from 'crypto';

import { validateBase64 } from './Validators';

export const SIGNED_FIELD_NAMES = ['total_amount', 'transaction_uuid', 'product_code'] as const;

export type SignedFieldName = (typeof SIGNED_FIELD_NAMES)[number];

export interface SignaturePayload {
  total_amount: string;
  transaction_uuid: string;
  product_code: string;
}

export interface DecodedResponseBody extends Record<string, unknown> {
  signature?: string;
  signed_field_names?: string;
}

export interface EpayEndpoints {
  paymentFormUrl: string;
  statusCheckUrl: string;
}

export interface HtmlPayload extends Record<string, string> {
  amount: string;
  failure_url: string;
  product_code: string;
  product_delivery_charge: string;
  product_service_charge: string;
  signature: string;
  signed_field_names: string;
  success_url: string;
  tax_amount: string;
  total_amount: string;
  transaction_uuid: string;
}

export function getEpayEndpoints(environment: 'test' | 'production'): EpayEndpoints {
  if (environment === 'production') {
    return {
      paymentFormUrl: 'https://epay.esewa.com.np/api/epay/main/v2/form',
      statusCheckUrl: 'https://esewa.com.np/api/epay/transaction/status/',
    };
  }

  return {
    paymentFormUrl: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
    statusCheckUrl: 'https://rc.esewa.com.np/api/epay/transaction/status/',
  };
}

export function buildSignature(payload: SignaturePayload, secretKey: string): {
  signature: string;
  signed_field_names: string;
  canonicalPayload: string;
} {
  const signed_field_names = SIGNED_FIELD_NAMES.join(',');
  const canonicalPayload = SIGNED_FIELD_NAMES.map((fieldName) => `${fieldName}=${payload[fieldName]}`).join(',');
  const signature = crypto.createHmac('sha256', secretKey).update(canonicalPayload).digest('base64');

  return {
    signature,
    signed_field_names,
    canonicalPayload,
  };
}

export function buildPaymentPayload(input: {
  amount: string;
  tax_amount: string;
  product_service_charge: string;
  product_delivery_charge: string;
  total_amount: string;
  transaction_uuid: string;
  product_code: string;
  success_url: string;
  failure_url: string;
  secretKey: string;
}): {
  payment_url: string;
  form_payload: Record<string, string>;
  signature: string;
  signed_field_names: string;
} {
  const signatureResult = buildSignature(
    {
      total_amount: input.total_amount,
      transaction_uuid: input.transaction_uuid,
      product_code: input.product_code,
    },
    input.secretKey,
  );

  return {
    payment_url: '',
    form_payload: {
      amount: input.amount,
      failure_url: input.failure_url,
      product_code: input.product_code,
      product_delivery_charge: input.product_delivery_charge,
      product_service_charge: input.product_service_charge,
      signature: signatureResult.signature,
      signed_field_names: signatureResult.signed_field_names,
      success_url: input.success_url,
      tax_amount: input.tax_amount,
      total_amount: input.total_amount,
      transaction_uuid: input.transaction_uuid,
    },
    signature: signatureResult.signature,
    signed_field_names: signatureResult.signed_field_names,
  };
}

export function generateAutoSubmitHtml(paymentUrl: string, payload: HtmlPayload): string {
  const htmlPayloadEntries = [
    ['amount', payload.amount],
    ['tax_amount', payload.tax_amount],
    ['product_service_charge', payload.product_service_charge],
    ['product_delivery_charge', payload.product_delivery_charge],
    ['total_amount', payload.total_amount],
    ['transaction_uuid', payload.transaction_uuid],
    ['product_code', payload.product_code],
    ['success_url', payload.success_url],
    ['failure_url', payload.failure_url],
    ['signed_field_names', payload.signed_field_names],
    ['signature', payload.signature],
  ] as const;

  const hiddenInputs = htmlPayloadEntries
    .map(
      ([name, value]) =>
        `    <input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
    )
    .join('\n');

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>Redirecting to eSewa...</title>',
    '</head>',
    '<body onload="document.forms[0].submit()">',
    '  <p>Redirecting to eSewa...</p>',
    `  <form action="${escapeHtml(paymentUrl)}" method="POST">`,
    hiddenInputs,
    '  </form>',
    '</body>',
    '</html>',
  ].join('\n');
}

export function generateIntegrationSnippets(paymentUrl: string, payload: HtmlPayload): {
  curl: string;
  javascript_fetch: string;
  javascript_form: string;
} {
  const formPayload = toFormEncodedPayload(payload);
  const escapedPaymentUrl = escapeJavaScriptString(paymentUrl);

  return {
    curl: `curl -X POST '${escapeShellSingleQuotes(paymentUrl)}' -H 'Content-Type: application/x-www-form-urlencoded' --data '${escapeShellSingleQuotes(formPayload)}'`,
    javascript_fetch: [
      `await fetch('${escapedPaymentUrl}', {`,
      `  method: 'POST',`,
      `  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },`,
      `  body: new URLSearchParams(${JSON.stringify(payload)}).toString(),`,
      `});`,
    ].join('\n'),
    javascript_form: [
      'const form = document.createElement(\'form\');',
      `form.action = '${escapedPaymentUrl}';`,
      "form.method = 'POST';",
      "form.style.display = 'none';",
      ...Object.entries(payload).map(
        ([name, value]) => `form.appendChild(createHiddenInput('${escapeJavaScriptString(name)}', '${escapeJavaScriptString(value)}'));`,
      ),
      'document.body.appendChild(form);',
      'form.submit();',
      '',
      'function createHiddenInput(name, value) {',
      "  const input = document.createElement('input');",
      "  input.type = 'hidden';",
      '  input.name = name;',
      '  input.value = value;',
      '  return input;',
      '}',
    ].join('\n'),
  };
}

export function decodeSuccessResponse(encodedValue: string): DecodedResponseBody {
  validateBase64(encodedValue);

  const normalized = normalizeBase64(encodedValue);
  const decoded = Buffer.from(normalized, 'base64').toString('utf8');

  if (decoded.trim().length === 0) {
    throw new Error('Encoded response decoded to an empty payload.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(decoded) as DecodedResponseBody;
  } catch {
    throw new Error('Encoded response is valid base64 but does not contain valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Decoded response must be a JSON object.');
  }

  return parsed as DecodedResponseBody;
}

export function normalizeStatus(status: string | undefined): 'COMPLETE' | 'PENDING' | 'FAILED' | 'REFUNDED' | 'INVALID' {
  const normalized = String(status ?? '').trim().toUpperCase();

  if (normalized === 'COMPLETE') {
    return 'COMPLETE';
  }

  if (normalized === 'PENDING') {
    return 'PENDING';
  }

  if (['FULL_REFUND', 'PARTIAL_REFUND', 'REFUNDED'].includes(normalized)) {
    return 'REFUNDED';
  }

  if (['FAILED', 'CANCELED', 'CANCELLED'].includes(normalized)) {
    return 'FAILED';
  }

  return 'INVALID';
}

function normalizeBase64(value: string): string {
  return value.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJavaScriptString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r');
}

function escapeShellSingleQuotes(value: string): string {
  return value.replace(/'/g, `'"'"'`);
}

function toFormEncodedPayload(payload: HtmlPayload): string {
  return Object.entries(payload)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');
}