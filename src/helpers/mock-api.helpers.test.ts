import { describe, expect, it } from 'vitest';

import * as MockApiUtils from './mock-api.helpers';

describe('parseMockFailureRate', () => {
  it.each([
    ['', 0],
    ['?other=1', 0],
    ['?mockFailRate=0.5', 0.5],
    ['?mockFailRate=1', 1],
    ['?mockFailRate=0', 0],
  ])('reads %j as %d', (search, rate) => {
    expect(MockApiUtils.parseMockFailureRate(search)).toBe(rate);
  });

  it.each([
    ['?mockFailRate=2', 1],
    ['?mockFailRate=-1', 0],
  ])('clamps %j to %d', (search, rate) => {
    expect(MockApiUtils.parseMockFailureRate(search)).toBe(rate);
  });

  it.each(['?mockFailRate=abc', '?mockFailRate=Infinity', '?mockFailRate='])(
    'turns an unreadable value (%j) into 0',
    (search) => {
      expect(MockApiUtils.parseMockFailureRate(search)).toBe(0);
    }
  );
});
