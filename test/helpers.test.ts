import { describe, expect, it } from 'vitest';

import {
  buildSignature,
  decodeSuccessResponse,
  generateAutoSubmitHtml,
  normalizeStatus,
} from '../nodes/Esewa/Helpers';
import { buildCreatePaymentResponse } from '../nodes/Esewa/GenericFunctions';
import { validateBase64, validateUrl } from '../nodes/Esewa/Validators';

describe('eSewa helpers', () => {
  it('generates the documented signature example', () => {
    const result = buildSignature(
      {
        total_amount: '100',
        transaction_uuid: '11-201-13',
        product_code: 'EPAYTEST',
      },
      '8gBm/:&EnhH.1/q(',
    );

    expect(result.signature).toBe('+jWFkfo8GeBSZ0iFw2O2QQ/hwHAjSPo7Tlbf/HWw50A=');
    expect(result.signed_field_names).toBe('total_amount,transaction_uuid,product_code');
  });

  it('decodes the documented base64 success payload', () => {
    const decoded = decodeSuccessResponse(
      'eyJ0cmFuc2FjdGlvbl9jb2RlIjoiMDAwQVdFTyIsInN0YXR1cyI6IkNPTVBMRVRFIiwidG90YWxfYW1vdW50IjoiMTAwMC4wIiwidHJhbnNhY3Rpb25fdXVpZCI6IjI1MDYxMC0xNjI0MTMiLCJwcm9kdWN0X2NvZGUiOiJFUEFZVEVTVCIsInNpZ25lZF9maWVsZF9uYW1lcyI6InRyYW5zYWN0aW9uX2NvZGUsc3RhdHVzLHRvdGFsX2Ftb3VudCx0cmFuc2FjdGlvbl91dWlkLHByb2R1Y3RfY29kZSxzaWduZWRfZmllbGRfbmFtZXMiLCJzaWduYXR1cmUiOiI2MkdjZlpUbVZremh0VWVoK1FKMUFxaUpyam9XV0dvZjNVK2VUUFRaN2ZBPSJ9',
    );

    expect(decoded).toMatchObject({
      status: 'COMPLETE',
      transaction_uuid: '250610-162413',
      product_code: 'EPAYTEST',
    });
  });

  it('rejects invalid base64 input', () => {
    expect(() => validateBase64('not-base64')).toThrow('Encoded response must be valid base64.');
  });

  it('validates urls', () => {
    expect(() => validateUrl('https://example.com/success', 'Success URL')).not.toThrow();
    expect(() => validateUrl('ftp://example.com', 'Success URL')).toThrow('Success URL must use HTTP or HTTPS.');
  });

  it('normalizes eSewa response statuses', () => {
    expect(normalizeStatus('COMPLETE')).toBe('COMPLETE');
    expect(normalizeStatus('FULL_REFUND')).toBe('REFUNDED');
    expect(normalizeStatus('CANCELED')).toBe('FAILED');
    expect(normalizeStatus('unknown')).toBe('INVALID');
  });

  it('builds an auto-submit html document', () => {
    const html = generateAutoSubmitHtml('https://rc-epay.esewa.com.np/api/epay/main/v2/form', {
      amount: '100',
      failure_url: 'https://example.com/failure',
      product_code: 'EPAYTEST',
      product_delivery_charge: '0',
      product_service_charge: '0',
      signature: 'sig',
      signed_field_names: 'total_amount,transaction_uuid,product_code',
      success_url: 'https://example.com/success',
      tax_amount: '10',
      total_amount: '110',
      transaction_uuid: '241028',
    });

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('action="https://rc-epay.esewa.com.np/api/epay/main/v2/form"');
    expect(html).toContain('name="signature" value="sig"');
    expect(html).toContain('body onload="document.forms[0].submit()"');
  });

  it('auto calculates total amount when it is omitted', () => {
    const response = buildCreatePaymentResponse({
      request: {
        amount: '100',
        tax_amount: '10',
        product_service_charge: '0',
        product_delivery_charge: '0',
        total_amount: '',
        transaction_uuid: '241028',
        success_url: 'https://example.com/success',
        failure_url: 'https://example.com/failure',
      },
      credentials: {
        merchantProductCode: 'EPAYTEST',
        secretKey: '8gBm/:&EnhH.1/q(',
        environment: 'test',
      },
    });

    expect(response.environment).toBe('test');
    expect(response.payment_url).toBe('https://rc-epay.esewa.com.np/api/epay/main/v2/form');
    expect(response.generated_signature).toBeDefined();
    expect(response.form_payload?.product_code).toBe('EPAYTEST');
    expect(response.form_payload.total_amount).toBe('110');
    expect(response.auto_submit_html).toContain('name="total_amount" value="110"');
  });

  it('returns the minimal production payload', () => {
    const response = buildCreatePaymentResponse({
      request: {
        amount: '100',
        tax_amount: '10',
        product_service_charge: '0',
        product_delivery_charge: '0',
        total_amount: '',
        transaction_uuid: '241028',
        success_url: 'https://example.com/success',
        failure_url: 'https://example.com/failure',
      },
      credentials: {
        merchantProductCode: 'LIVECODE',
        secretKey: 'live-secret',
        environment: 'production',
      },
    });

    expect(response).toEqual({
      environment: 'production',
      payment_url: 'https://epay.esewa.com.np/api/epay/main/v2/form',
    });
  });
});