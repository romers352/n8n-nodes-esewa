import type { IExecuteFunctions, IDataObject } from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

export interface RequestOptions {
  method: 'GET' | 'POST';
  url: string;
  qs?: IDataObject;
  body?: IDataObject;
  headers?: IDataObject;
  timeoutMs?: number;
  retries?: number;
}

export async function requestWithRetry<T>(
  context: IExecuteFunctions,
  options: RequestOptions,
): Promise<T> {
  const maxAttempts = Math.max(1, options.retries ?? 3);
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = (await context.helpers.httpRequest({
        method: options.method,
        url: options.url,
        qs: options.qs,
        body: options.body,
        headers: options.headers,
        json: true,
        timeout: options.timeoutMs ?? 10000,
        returnFullResponse: true,
      } as never)) as {
        statusCode?: number;
        body?: T;
      };

      const statusCode = response.statusCode ?? 200;

      if (statusCode < 200 || statusCode >= 300) {
        throw new NodeApiError(context.getNode(), response as never, {
          message: `Unexpected HTTP status ${statusCode} from eSewa.`,
        });
      }

      return (response.body ?? (response as unknown as T)) as T;
    } catch (error) {
      lastError = error;

      if (attempt < maxAttempts && isRetryableError(error)) {
        continue;
      }

      if (error instanceof NodeOperationError || error instanceof NodeApiError) {
        throw error;
      }

      throw new NodeOperationError(
        context.getNode(),
        error instanceof Error ? error.message : 'Request to eSewa failed.',
      );
    }
  }

  throw new NodeOperationError(
    context.getNode(),
    lastError instanceof Error ? lastError.message : 'Request to eSewa failed.',
  );
}

function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();

  return (
    message.includes('timeout') ||
    message.includes('econnreset') ||
    message.includes('etimedout') ||
    message.includes('eai_again') ||
    message.includes('temporary failure') ||
    message.includes('fetch failed')
  );
}