import type { INodeProperties, INodeTypeDescription } from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

export const description: INodeTypeDescription = {
  displayName: 'Esewa',
  name: 'esewa',
  icon: 'file:icon.png',
  group: ['transform'],
  version: 1,
  subtitle: '={{$parameter["operation"]}}',
  description: 'Create, verify, and validate eSewa ePay transactions.',
  defaults: {
    name: 'Esewa',
  },
  inputs: [NodeConnectionTypes.Main],
  outputs: [NodeConnectionTypes.Main],
  credentials: [
    {
      name: 'esewaApi',
      required: true,
    },
  ],
  properties: [
    {
      displayName: 'Resource',
      name: 'resource',
      type: 'options',
      default: 'payment',
      noDataExpression: true,
      options: [
        {
          name: 'Payment',
          value: 'payment',
          description: 'Create and verify payment requests.',
        },
        {
          name: 'Utility',
          value: 'utility',
          description: 'Decode callbacks and work with signatures.',
        },
      ],
    },
    {
      displayName: 'Operation',
      name: 'operation',
      type: 'options',
      default: 'createPayment',
      noDataExpression: true,
      options: [
        {
          name: 'Create Payment',
          value: 'createPayment',
          description: 'Build the eSewa payment form payload and signature.',
          action: 'Create a payment request',
        },
        {
          name: 'Verify Payment',
          value: 'verifyPayment',
          description: 'Call the eSewa status check endpoint.',
          action: 'Verify a payment status',
        },
        {
          name: 'Decode Success Response',
          value: 'decodeSuccessResponse',
          description: 'Decode a Base64-encoded success callback payload.',
          action: 'Decode a success callback',
        },
      ],
    },
    {
      displayName: 'Amount',
      name: 'amount',
      type: 'string',
      default: '',
      placeholder: '100',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment'],
        },
      },
      description: 'Product amount before tax and charges.',
    },
    {
      displayName: 'Tax Amount',
      name: 'tax_amount',
      type: 'string',
      default: '0',
      placeholder: '0',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment'],
        },
      },
      description: 'Tax amount to include in the payment form.',
    },
    {
      displayName: 'Product Service Charge',
      name: 'product_service_charge',
      type: 'string',
      default: '0',
      placeholder: '0',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment'],
        },
      },
      description: 'Merchant service charge included in the payment form.',
    },
    {
      displayName: 'Product Delivery Charge',
      name: 'product_delivery_charge',
      type: 'string',
      default: '0',
      placeholder: '0',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment'],
        },
      },
      description: 'Merchant delivery charge included in the payment form.',
    },
    {
      displayName: 'Total Amount',
      name: 'total_amount',
      type: 'string',
      default: '',
      placeholder: '110',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment', 'verifyPayment'],
        },
      },
      description: 'Total payment amount. Leave empty to auto-calculate from amount + tax + charges.',
    },
    {
      displayName: 'Transaction UUID',
      name: 'transaction_uuid',
      type: 'string',
      default: '',
      placeholder: '241028-162413',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment', 'verifyPayment'],
        },
      },
      description: 'Unique payment identifier using only letters, numbers, and hyphens.',
    },
    {
      displayName: 'Success URL',
      name: 'success_url',
      type: 'string',
      default: '',
      placeholder: 'https://example.com/esewa/success',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment'],
        },
      },
      description: 'Redirect target after a successful payment.',
    },
    {
      displayName: 'Failure URL',
      name: 'failure_url',
      type: 'string',
      default: '',
      placeholder: 'https://example.com/esewa/failure',
      displayOptions: {
        show: {
          resource: ['payment'],
          operation: ['createPayment'],
        },
      },
      description: 'Redirect target after a failed or pending payment.',
    },
    {
      displayName: 'Encoded String',
      name: 'encoded_string',
      type: 'string',
      default: '',
      placeholder: 'eyJ0cmFuc2FjdGlvbl9jb2RlIjoiLi4uIn0=',
      displayOptions: {
        show: {
          resource: ['utility'],
          operation: ['decodeSuccessResponse'],
        },
      },
      description: 'Base64-encoded success callback payload from eSewa.',
    },
  ] as INodeProperties[],
};