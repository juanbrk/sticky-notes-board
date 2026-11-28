const FAILURE_RATE_PARAM = 'mockFailRate';

/**
 * Reads the mock API's failure rate from the page URL, so QA can reach the
 * error states from the browser. Off unless the flag is set.
 *
 * @param search - The page's query string (`window.location.search`)
 * @returns A rate from 0 to 1: a value above 1 is clamped, anything unreadable is 0
 *
 * @example
 * parseMockFailureRate('?mockFailRate=0.5'); // 0.5
 * parseMockFailureRate('?mockFailRate=abc'); // 0
 */
export const parseMockFailureRate = (search: string): number => {
  const rate = Number(new URLSearchParams(search).get(FAILURE_RATE_PARAM));
  return Number.isFinite(rate) ? Math.min(Math.max(rate, 0), 1) : 0;
};
