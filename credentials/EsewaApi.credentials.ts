import type { ICredentialType, INodeProperties } from 'n8n-workflow';

export class EsewaApi implements ICredentialType {
  name = 'esewaApi';

  displayName = 'eSewa API';

  documentationUrl = 'https://developer.esewa.com.np/pages/Epay#integration';

  properties: INodeProperties[] = [
    {
      displayName: 'Merchant/Product Code',
      name: 'merchantProductCode',
      type: 'string',
      default: '',
      placeholder: 'EPAYTEST',
      description: 'Use EPAYTEST in Sandbox or your live merchant/product code in Production.',
      required: true,
    },
    {
      displayName: 'Secret Key',
      name: 'secretKey',
      type: 'string',
      typeOptions: {
        password: true,
      },
      default: '',
      description: 'Use the sandbox secret key for Test or your live secret key for Production.',
      required: true,
    },
    {
      displayName: 'Environment',
      name: 'environment',
      type: 'options',
      default: 'test',
      options: [
        {
          name: 'Test (Sandbox)',
          value: 'test',
          description: 'Sandbox endpoint, EPAYTEST, and sandbox secret key required.',
        },
        {
          name: 'Production',
          value: 'production',
          description: 'Live payments. A verified merchant account and live credentials are required.',
        },
      ],
      description: 'Choose the API endpoints to use.',
      required: true,
    },
    {
      displayName: 'Sandbox Mode',
      name: 'sandboxNotice',
      type: 'notice',
      default: '',
      displayOptions: {
        show: {
          environment: ['test'],
        },
      },
      description:
        'Sandbox mode uses https://rc-epay.esewa.com.np/api/epay/main/v2/form. Use EPAYTEST and the sandbox secret key.',
    },
    {
      displayName: 'Production Mode',
      name: 'productionNotice',
      type: 'notice',
      default: '',
      displayOptions: {
        show: {
          environment: ['production'],
        },
      },
      description:
        'Live payments will be processed through https://epay.esewa.com.np/api/epay/main/v2/form. A verified eSewa merchant account and live credentials are required.',
    },
  ];
}