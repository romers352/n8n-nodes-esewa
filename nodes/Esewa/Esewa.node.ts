import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeType } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { description } from './Description';
import {
  buildCreatePaymentResponse,
  buildRedirectPageResponse,
  buildSignatureResponse,
  decodePaymentCallback,
  getCredentialValues,
  verifyPaymentStatus,
  verifySignature,
  type EsewaCredentials,
} from './GenericFunctions';
import {
  validateAmount,
  validateBase64,
  validateMerchantCode,
  validateSignature,
  validateTransactionUuid,
  validateUrl,
} from './Validators';

export class Esewa implements INodeType {
  description = description;

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const returnData: INodeExecutionData[] = [];
    const items = this.getInputData();

    const credentials = getCredentialValues((await this.getCredentials('esewaApi')) as EsewaCredentials);

    for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
      try {
        const resource = this.getNodeParameter('resource', itemIndex) as string;
        const operation = this.getNodeParameter('operation', itemIndex) as string;

        if (resource === 'payment') {
          if (operation === 'createPayment') {
            const request = readCreatePaymentRequest(this, itemIndex);
            const response = buildCreatePaymentResponse({ request, credentials });
            returnData.push({ json: response as unknown as IDataObject });
            continue;
          }

          if (operation === 'generateRedirectPage') {
            const request = readCreatePaymentRequest(this, itemIndex);
            const response = buildRedirectPageResponse({ request, credentials });
            returnData.push({ json: response as unknown as IDataObject });
            continue;
          }

          if (operation === 'verifyPayment') {
            const transactionUuid = this.getNodeParameter('transaction_uuid', itemIndex) as string;
            const totalAmount = this.getNodeParameter('total_amount', itemIndex) as string;
            const productCode = this.getNodeParameter('product_code', itemIndex, '') as string;

            validateTransactionUuid(transactionUuid);
            validateAmount(totalAmount, 'Total Amount');
            if (productCode.trim().length > 0) {
              validateMerchantCode(productCode);
            }

            const response = await verifyPaymentStatus(this, {
              credentials,
              product_code: productCode,
              total_amount: totalAmount,
              transaction_uuid: transactionUuid,
            });

            returnData.push({ json: response as unknown as IDataObject });
            continue;
          }
        }

        if (resource === 'utility') {
          if (operation === 'decodeSuccessResponse') {
            const encodedString = this.getNodeParameter('encoded_string', itemIndex) as string;
            validateBase64(encodedString);

            const response = decodePaymentCallback(encodedString);
            returnData.push({ json: response as unknown as IDataObject });
            continue;
          }

          if (operation === 'generateSignature') {
            const payload = readSignaturePayload(this, itemIndex);
            const secretKey = this.getNodeParameter('secret_key', itemIndex) as string;

            if (secretKey.trim().length === 0) {
              throw new NodeOperationError(this.getNode(), 'Secret Key is required.');
            }

            const response = buildSignatureResponse({
              payload,
              secretKey,
              fallbackProductCode: credentials.merchantProductCode,
            });

            returnData.push({ json: response as unknown as IDataObject });
            continue;
          }

          if (operation === 'validateSignature') {
            const payload = readSignaturePayload(this, itemIndex);
            const secretKey = this.getNodeParameter('secret_key', itemIndex) as string;
            const receivedSignature = this.getNodeParameter('received_signature', itemIndex) as string;

            if (secretKey.trim().length === 0) {
              throw new NodeOperationError(this.getNode(), 'Secret Key is required.');
            }

            validateSignature(receivedSignature);

            const response = verifySignature({
              receivedSignature,
              payload,
              secretKey,
              fallbackProductCode: credentials.merchantProductCode,
            });

            returnData.push({ json: response as unknown as IDataObject });
            continue;
          }
        }

        throw new NodeOperationError(this.getNode(), `Unsupported resource or operation: ${resource}.${operation}`);
      } catch (error) {
        if (error instanceof NodeOperationError) {
          throw error;
        }

        throw new NodeOperationError(
          this.getNode(),
          error instanceof Error ? error.message : 'An unknown eSewa error occurred.',
        );
      }
    }

    return [returnData];
  }
}

function readCreatePaymentRequest(context: IExecuteFunctions, itemIndex: number) {
  const amount = context.getNodeParameter('amount', itemIndex) as string;
  const taxAmount = context.getNodeParameter('tax_amount', itemIndex, '0') as string;
  const productServiceCharge = context.getNodeParameter('product_service_charge', itemIndex, '0') as string;
  const productDeliveryCharge = context.getNodeParameter('product_delivery_charge', itemIndex, '0') as string;
  const totalAmount = context.getNodeParameter('total_amount', itemIndex, '') as string;
  const transactionUuid = context.getNodeParameter('transaction_uuid', itemIndex) as string;
  const successUrl = context.getNodeParameter('success_url', itemIndex) as string;
  const failureUrl = context.getNodeParameter('failure_url', itemIndex) as string;

  validateAmount(amount, 'Amount');
  validateAmount(taxAmount, 'Tax Amount', { allowZero: true });
  validateAmount(productServiceCharge, 'Product Service Charge', { allowZero: true });
  validateAmount(productDeliveryCharge, 'Product Delivery Charge', { allowZero: true });
  if (totalAmount.trim().length > 0) {
    validateAmount(totalAmount, 'Total Amount');
  }
  validateTransactionUuid(transactionUuid);
  validateUrl(successUrl, 'Success URL');
  validateUrl(failureUrl, 'Failure URL');

  return {
    amount,
    failure_url: failureUrl,
    product_delivery_charge: productDeliveryCharge,
    product_service_charge: productServiceCharge,
    success_url: successUrl,
    tax_amount: taxAmount,
    total_amount: totalAmount,
    transaction_uuid: transactionUuid,
  };
}

function readSignaturePayload(context: IExecuteFunctions, itemIndex: number) {
  const totalAmount = context.getNodeParameter('total_amount', itemIndex) as string;
  const transactionUuid = context.getNodeParameter('transaction_uuid', itemIndex) as string;
  const productCode = context.getNodeParameter('product_code', itemIndex, '') as string;

  validateAmount(totalAmount, 'Total Amount');
  validateTransactionUuid(transactionUuid);

  if (productCode.trim().length > 0) {
    validateMerchantCode(productCode);
  }

  return {
    product_code: productCode,
    total_amount: totalAmount,
    transaction_uuid: transactionUuid,
  };
}