import { describe, expect, it } from 'vitest';
import { isZoomFactor, nextZoom } from './zoom';

describe('nextZoom', () => {
  it('walks the steps in and out from 100%', () => {
    expect(nextZoom(1, 'in')).toBe(1.1);
    expect(nextZoom(1.1, 'in')).toBe(1.25);
    expect(nextZoom(1, 'out')).toBe(0.9);
  });

  it('stops at both ends', () => {
    expect(nextZoom(2, 'in')).toBe(2);
    expect(nextZoom(0.8, 'out')).toBe(0.8);
  });

  it('steps from a hand-written factor to the next step in that direction', () => {
    expect(nextZoom(1.2, 'in')).toBe(1.25);
    expect(nextZoom(1.2, 'out')).toBe(1.1);
  });

  it('counts a factor a hair off a step as on it', () => {
    expect(nextZoom(1.1000000001, 'in')).toBe(1.25);
    expect(nextZoom(1.0999999999, 'out')).toBe(1);
  });

  it('resets to 100% from anywhere', () => {
    expect(nextZoom(1.75, 'reset')).toBe(1);
  });
});

describe('isZoomFactor', () => {
  it('takes a number between the two ends and nothing else', () => {
    expect(isZoomFactor(1.2)).toBe(true);
    expect(isZoomFactor(0.8)).toBe(true);
    expect(isZoomFactor(2)).toBe(true);
    expect(isZoomFactor(0.5)).toBe(false);
    expect(isZoomFactor(3)).toBe(false);
    expect(isZoomFactor('1')).toBe(false);
  });
});
