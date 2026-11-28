// 1. Requests and responses

/** A request to the notes API. Bodies cross the boundary as JSON strings, as over HTTP. */
export type NotesApiRequest =
  { method: 'GET'; path: '/notes' } | { method: 'PUT'; path: '/notes'; body: string };

/** Like `fetch`, an HTTP error is a response with an error status, not a rejection. */
export interface NotesApiResponse {
  status: number;
  body: string;
}

/** Whatever answers notes requests: the in-app mock server, or `fetch` to a real server. */
export interface NotesApiClient {
  request: (request: NotesApiRequest) => Promise<NotesApiResponse>;
}

// 2. Mock server options

/** The part of the Web Storage API the mock server uses as its database. */
export type MockServerStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface DelayRange {
  min: number;
  max: number;
}

export interface MockNotesServerOptions {
  /** Where the server keeps the board; separate from the localStorage repository's key. */
  storageKey?: string;
  /** Called on every request: touching `window.localStorage` throws when storage is blocked. */
  getStorage?: () => MockServerStorage;
  /** The simulated network delay of each request, in milliseconds. */
  delayRangeMs?: DelayRange;
  /** Share of requests answered with 503, from 0 (never) to 1 (always). */
  failureRate?: number;
  /** Returns a number in [0, 1), like `Math.random`; drives the delay, then the failure. */
  random?: () => number;
}
