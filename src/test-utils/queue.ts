import type { QueueMessage } from 'src/test-utils/types';

import { http, HttpResponse } from 'msw';

import { server } from 'src/test-utils/server';

const QUEUE_API_PATH = '/api/v3/topic';
const QUEUE_API_URL = `https://fra1.vercel-queue.com${QUEUE_API_PATH}`;
const MULTIPART_BOUNDARY = /boundary=(?<boundary>[^;]+)/;
const HEADER_BODY_SEPARATOR = '\r\n\r\n';
const LINE_BREAK = '\r\n';

export function serveQueueBatchSends(topic: string): QueueMessage[][] {
  const sends: QueueMessage[][] = [];

  server.use(
    http.post(`${QUEUE_API_URL}/${topic}/batch`, async ({ request }) => {
      const boundary =
        MULTIPART_BOUNDARY.exec(request.headers.get('content-type') ?? '')
          ?.groups?.boundary ?? '';
      const messages = parseMultipartMessages(await request.text(), boundary);
      sends.push(messages);

      return HttpResponse.json({
        results: messages.map((_message, index) => ({
          status: 'sent',
          messageId: `msg_${sends.length}_${index}`,
        })),
      });
    }),
  );

  return sends;
}

export function serveFailingQueueBatchSends(topic: string): void {
  server.use(
    http.post(`${QUEUE_API_URL}/${topic}/batch`, async ({ request }) => {
      const boundary =
        MULTIPART_BOUNDARY.exec(request.headers.get('content-type') ?? '')
          ?.groups?.boundary ?? '';
      const messages = parseMultipartMessages(await request.text(), boundary);

      return HttpResponse.json({
        results: messages.map(() => ({
          status: 'failed',
          statusCode: 500,
          error: 'Queue is down',
          retryable: true,
        })),
      });
    }),
  );
}

export function buildDeliveryRequest(topic: string, message: unknown): Request {
  return new Request(`http://localhost/api/queues/${topic}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'ce-type': 'com.vercel.queue.v2beta',
      'ce-vqsqueuename': topic,
      'ce-vqsconsumergroup': topic,
      'ce-vqsmessageid': 'msg_1',
      'ce-vqsreceipthandle': 'receipt_1',
    },
    body: JSON.stringify(message),
  });
}

function parseMultipartMessages(
  multipartText: string,
  boundary: string,
): QueueMessage[] {
  return multipartText
    .split(`--${boundary}`)
    .slice(1, -1)
    .map((part) => {
      const content = part.slice(LINE_BREAK.length, -LINE_BREAK.length);
      const separatorIndex = content.indexOf(HEADER_BODY_SEPARATOR);

      return {
        payload: JSON.parse(
          content.slice(separatorIndex + HEADER_BODY_SEPARATOR.length),
        ),
      };
    });
}
