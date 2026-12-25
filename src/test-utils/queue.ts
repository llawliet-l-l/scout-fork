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
