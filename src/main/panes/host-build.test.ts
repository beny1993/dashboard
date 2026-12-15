import { describe, expect, it } from 'vitest';
import { hostBuildVerdict } from './host-build';

describe('hostBuildVerdict', () => {
  it('adopts a host of this build, shells or not', () => {
    expect(hostBuildVerdict('2.74.0+5dd39fea0000', '2.74.0+5dd39fea0000', 0)).toBe('adopt');
    expect(hostBuildVerdict('2.74.0+5dd39fea0000', '2.74.0+5dd39fea0000', 3)).toBe('adopt');
  });

  it('replaces a host of another build that holds no shells', () => {
    expect(hostBuildVerdict('2.74.0+5dd39fea0000', '2.72.0+0123456789ab', 0)).toBe('replace');
  });

  it('keeps a host of another build that holds shells, so nothing is lost', () => {
    expect(hostBuildVerdict('2.74.0+5dd39fea0000', '2.72.0+0123456789ab', 2)).toBe('keep-older');
  });

  it('takes a host too old to say its build for another build', () => {
    expect(hostBuildVerdict('2.74.0+5dd39fea0000', undefined, 0)).toBe('replace');
    expect(hostBuildVerdict('2.74.0+5dd39fea0000', undefined, 1)).toBe('keep-older');
  });
});
