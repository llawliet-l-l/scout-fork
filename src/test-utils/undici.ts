import type { Dispatcher as DispatcherType } from 'undici';

import { AsyncLocalStorage } from 'node:async_hooks';

import { Dispatcher, getGlobalDispatcher, setGlobalDispatcher } from 'undici';

type RequestBody = DispatcherType.DispatchOptions['body'];
type RequestHeaders = DispatcherType.DispatchOptions['headers'];

class MswDispatcher extends Dispatcher {
  readonly #realDispatcher: DispatcherType;

  constructor(realDispatcher: DispatcherType) {
    super();
    this.#realDispatcher = realDispatcher;
  }

  override dispatch(
    options: DispatcherType.DispatchOptions,
    handler: DispatcherType.DispatchHandlers,
  ): boolean {
    if (isForwardingToMsw.getStore()) {
      return this.#realDispatcher.dispatch(options, handler);
    }

    const abortController = new AbortController();
    handler.onConnect?.((error) => abortController.abort(error));
    isForwardingToMsw
      .run(true, async () =>
        runRequestThroughMsw(options, handler, abortController.signal),
      )
      .catch((error: unknown) => {
        handler.onError?.(
          error instanceof Error ? error : new Error(String(error)),
        );
      });

    return true;
  }
}

const isForwardingToMsw = new AsyncLocalStorage<boolean>();
let dispatcherBeforeMsw: DispatcherType | undefined;

export function startRoutingUndiciThroughMsw(): void {
  dispatcherBeforeMsw = getGlobalDispatcher();
  setGlobalDispatcher(new MswDispatcher(dispatcherBeforeMsw));
}

export function restoreUndiciDispatcher(): void {
  if (dispatcherBeforeMsw) {
    setGlobalDispatcher(dispatcherBeforeMsw);
  }
}

async function runRequestThroughMsw(
  options: DispatcherType.DispatchOptions,
  handler: DispatcherType.DispatchHandlers,
  signal: AbortSignal,
): Promise<void> {
  const url = new URL(options.path, options.origin);
  const mockedResponse = await fetch(url, {
    method: options.method,
    headers: buildHeaders(options.headers),
    body: await convertRequestBody(options.body),
    signal,
  });

  const rawHeaders = [...mockedResponse.headers].flatMap(([name, value]) => [
    Buffer.from(name),
    Buffer.from(value),
  ]);
  handler.onHeaders?.(
    mockedResponse.status,
    rawHeaders,
    () => undefined,
    mockedResponse.statusText,
  );
  const responseBody = Buffer.from(await mockedResponse.arrayBuffer());
  if (responseBody.length > 0) {
    handler.onData?.(responseBody);
  }
  handler.onComplete?.([]);
}

function buildHeaders(headers: RequestHeaders): Headers {
  const requestHeaders = new Headers();
  if (!headers) {
    return requestHeaders;
  }
  if (Array.isArray(headers)) {
    for (let index = 0; index < headers.length; index += 2) {
      requestHeaders.append(String(headers[index]), String(headers[index + 1]));
    }
    return requestHeaders;
  }
  const entries =
    Symbol.iterator in headers ? [...headers] : Object.entries(headers);
  for (const [name, value] of entries) {
    for (const headerValue of [value ?? []].flat()) {
      requestHeaders.append(name, String(headerValue));
    }
  }
  return requestHeaders;
}

async function convertRequestBody(
  requestBody: RequestBody,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (requestBody === null || requestBody === undefined) {
    return null;
  }
  if (typeof requestBody === 'string' || requestBody instanceof Uint8Array) {
    return Uint8Array.from(Buffer.from(requestBody));
  }
  if (requestBody instanceof FormData) {
    return new Uint8Array(await new Response(requestBody).arrayBuffer());
  }
  const chunks: Buffer[] = [];
  for await (const chunk of requestBody as AsyncIterable<Uint8Array | string>) {
    chunks.push(Buffer.from(chunk));
  }
  return Uint8Array.from(Buffer.concat(chunks));
}
