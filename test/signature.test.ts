import { describe, expect, it } from 'vitest';

import { buildSignatureResponse, verifySignature } from '../nodes/Esewa/GenericFunctions';

describe('signature helpers', () => {
  it('generates a valid signature from payload values', () => {
    const result = buildSignatureResponse({
      payload: {
        total_amount: '100',
        transaction_uuid: '11-201-13',
        product_code: 'EPAYTEST',
      },
      secretKey: '8gBm/:&EnhH.1/q(',
    });

    expect(result.signature).toBe('+jWFkfo8GeBSZ0iFw2O2QQ/hwHAjSPo7Tlbf/HWw50A=');
    expect(result.signed_field_names).toBe('total_amount,transaction_uuid,product_code');
  });

  it('validates matching signatures', () => {
    const result = verifySignature({
      receivedSignature: '+jWFkfo8GeBSZ0iFw2O2QQ/hwHAjSPo7Tlbf/HWw50A=',
      payload: {
        total_amount: '100',
        transaction_uuid: '11-201-13',
        product_code: 'EPAYTEST',
      },
      secretKey: '8gBm/:&EnhH.1/q(',
    });

    expect(result.valid).toBe(true);
  });

  it('rejects mismatching signatures', () => {
    const result = verifySignature({
      receivedSignature: 'AAAA',
      payload: {
        total_amount: '100',
        transaction_uuid: '11-201-13',
        product_code: 'EPAYTEST',
      },
      secretKey: '8gBm/:&EnhH.1/q(',
    });

    expect(result.valid).toBe(false);
  });
});