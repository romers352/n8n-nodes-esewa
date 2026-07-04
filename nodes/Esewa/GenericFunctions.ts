import crypto from 'crypto';

import type { IExecuteFunctions } from 'n8n-workflow';

import {
  buildPaymentPayload,
  buildSignature,
  decodeSuccessResponse,
  generateAutoSubmitHtml,
  getEpayEndpoints,
  normalizeStatus,
  type HtmlPayload,
} from './Helpers';
import type { EsewaEnvironment } from './Validators';
import { requestWithRetry } from './Transport';

export interface EsewaCredentials {
  merchantProductCode: string;
  secretKey: string;
  environment: EsewaEnvironment;
}

export interface PaymentRequestInput {
  amount: string;
  tax_amount: string;
  product_service_charge: string;
  product_delivery_charge: string;
  total_amount: string;
  transaction_uuid: string;
  product_code?: string;
  success_url: string;
  failure_url: string;
}

export function getCredentialValues(credentials: EsewaCredentials): EsewaCredentials {
  if (credentials.environment !== 'test' && credentials.environment !== 'production') {
    throw new Error('Environment must be either test or production.');
  }

  return credentials;
}

export function resolveProductCode(inputProductCode: string | undefined, credentials: EsewaCredentials): string {
  return (inputProductCode && inputProductCode.trim().length > 0 ? inputProductCode : credentials.merchantProductCode).trim();
}

export function buildCreatePaymentResponse(input: {
  request: PaymentRequestInput;
  credentials: EsewaCredentials;
}): {
  environment: EsewaEnvironment;
  payment_url: string;
  generated_signature?: string;
  form_payload?: Record<string, string>;
  auto_submit_html?: string;
} {
  const endpoints = getEpayEndpoints(input.credentials.environment);
  const productCode = resolveProductCode(input.request.product_code, input.credentials);
  const totalAmount = resolveTotalAmount(input.request);
  const payload = buildPaymentPayload({
    amount: input.request.amount,
    failure_url: input.request.failure_url,
    product_code: productCode,
    product_delivery_charge: input.request.product_delivery_charge,
    product_service_charge: input.request.product_service_charge,
    secretKey: input.credentials.secretKey,
    success_url: input.request.success_url,
    tax_amount: input.request.tax_amount,
    total_amount: totalAmount,
    transaction_uuid: input.request.transaction_uuid,
  });

  const htmlPayload: HtmlPayload = {
    amount: input.request.amount,
    failure_url: input.request.failure_url,
    product_code: productCode,
    product_delivery_charge: input.request.product_delivery_charge,
    product_service_charge: input.request.product_service_charge,
    signature: payload.signature,
    signed_field_names: payload.signed_field_names,
    success_url: input.request.success_url,
    tax_amount: input.request.tax_amount,
    total_amount: totalAmount,
    transaction_uuid: input.request.transaction_uuid,
  };

  const response: {
    environment: EsewaEnvironment;
    payment_url: string;
    generated_signature?: string;
    form_payload?: Record<string, string>;
    auto_submit_html?: string;
  } = {
    environment: input.credentials.environment,
    payment_url: endpoints.paymentFormUrl,
  };

  if (input.credentials.environment === 'test') {
    response.generated_signature = payload.signature;
    response.form_payload = {
      ...payload.form_payload,
      product_code: productCode,
      total_amount: totalAmount,
    };
    response.auto_submit_html = generateAutoSubmitHtml(endpoints.paymentFormUrl, htmlPayload);
  }

  return response;
}

export function buildRedirectPageResponse(input: {
  request: PaymentRequestInput;
  credentials: EsewaCredentials;
}): {
  html: string;
} {
  const endpoints = getEpayEndpoints(input.credentials.environment);
  const productCode = resolveProductCode(input.request.product_code, input.credentials);
  const totalAmount = resolveTotalAmount(input.request);
  const payload = buildPaymentPayload({
    amount: input.request.amount,
    failure_url: input.request.failure_url,
    product_code: productCode,
    product_delivery_charge: input.request.product_delivery_charge,
    product_service_charge: input.request.product_service_charge,
    secretKey: input.credentials.secretKey,
    success_url: input.request.success_url,
    tax_amount: input.request.tax_amount,
    total_amount: totalAmount,
    transaction_uuid: input.request.transaction_uuid,
  });

  return {
    html: generateAutoSubmitHtml(endpoints.paymentFormUrl, {
      amount: input.request.amount,
      failure_url: input.request.failure_url,
      product_code: productCode,
      product_delivery_charge: input.request.product_delivery_charge,
      product_service_charge: input.request.product_service_charge,
      signature: payload.signature,
      signed_field_names: payload.signed_field_names,
      success_url: input.request.success_url,
      tax_amount: input.request.tax_amount,
      total_amount: totalAmount,
      transaction_uuid: input.request.transaction_uuid,
    }),
  };
}

export function buildSignatureResponse(input: {
  payload: {
    total_amount: string;
    transaction_uuid: string;
    product_code?: string;
  };
  secretKey: string;
  fallbackProductCode?: string;
}): {
  signature: string;
  signed_field_names: string;
} {
  const productCode = (input.payload.product_code ?? input.fallbackProductCode ?? '').trim();
  if (productCode.length === 0) {
    throw new Error('product_code is required to generate a signature.');
  }

  const result = buildSignature(
    {
      total_amount: input.payload.total_amount,
      transaction_uuid: input.payload.transaction_uuid,
      product_code: productCode,
    },
    input.secretKey,
  );

  return {
    signature: result.signature,
    signed_field_names: result.signed_field_names,
  };
}

export function verifySignature(input: {
  receivedSignature: string;
  payload: {
    total_amount: string;
    transaction_uuid: string;
    product_code?: string;
  };
  secretKey: string;
  fallbackProductCode?: string;
}): {
  valid: boolean;
} {
  const generated = buildSignatureResponse({
    payload: input.payload,
    secretKey: input.secretKey,
    fallbackProductCode: input.fallbackProductCode,
  });

  return {
    valid: timingSafeEqualBase64(input.receivedSignature, generated.signature),
  };
}

export function decodePaymentCallback(encodedValue: string): Record<string, unknown> {
  return decodeSuccessResponse(encodedValue) as Record<string, unknown>;
}

export async function verifyPaymentStatus(context: IExecuteFunctions, input: {
  credentials: EsewaCredentials;
  transaction_uuid: string;
  total_amount: string;
  product_code?: string;
}): Promise<Record<string, unknown> & { normalized_status: string }> {
  const endpoints = getEpayEndpoints(input.credentials.environment);
  const productCode = resolveProductCode(input.product_code, input.credentials);

  const response = await requestWithRetry<Record<string, unknown>>(context, {
    method: 'GET',
    url: endpoints.statusCheckUrl,
    qs: {
      product_code: productCode,
      total_amount: input.total_amount,
      transaction_uuid: input.transaction_uuid,
    },
    timeoutMs: 15000,
    retries: 3,
  });

  const normalizedStatus = normalizeStatus(String(response.status ?? response['status'] ?? ''));

  return {
    ...response,
    normalized_status: normalizedStatus,
  };
}

function timingSafeEqualBase64(left: string, right: string): boolean {
  try {
    const leftBuffer = Buffer.from(left, 'base64');
    const rightBuffer = Buffer.from(right, 'base64');

    if (leftBuffer.length !== rightBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(leftBuffer, rightBuffer);
  } catch {
    return false;
  }
}

function resolveTotalAmount(input: PaymentRequestInput): string {
  const calculatedTotal = sumAmountFields([
    input.amount,
    input.tax_amount,
    input.product_service_charge,
    input.product_delivery_charge,
  ]);

  if (input.total_amount.trim().length === 0) {
    return calculatedTotal;
  }

  const normalizedProvidedTotal = normalizeAmountString(input.total_amount);

  if (normalizedProvidedTotal !== calculatedTotal) {
    throw new Error(
      `Total Amount must equal amount + tax amount + product service charge + product delivery charge. Expected ${calculatedTotal}, got ${normalizedProvidedTotal}.`,
    );
  }

  return normalizedProvidedTotal;
}

function sumAmountFields(values: string[]): string {
  const total = values.reduce((sum, value) => sum + Number(value), 0);
  return normalizeAmountString(total.toFixed(2));
}

function normalizeAmountString(value: string): string {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    throw new Error('Amount values must be numeric.');
  }

  return numericValue
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d*[1-9])0+$/, '$1');
}