import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// node-pty@1.1.0's tarball ships its prebuilt mac spawn-helpers as 0644, and every pty spawn from them
// fails with "posix_spawnp failed". patches/node-pty@1.1.0.patch sets the bit (docs/panes/README.md).
// The prebuilds are installed on every OS but Windows, so Linux CI fails too if a mode hunk is lost.
const requireFromHere = createRequire(import.meta.url);
const nodePtyFolder = path.dirname(requireFromHere.resolve('node-pty/package.json'));

describe.skipIf(process.platform === 'win32')('node-pty prebuilt spawn-helper', () => {
  it.each(['darwin-arm64', 'darwin-x64'])('is executable in prebuilds/%s', (platform) => {
    const mode = statSync(path.join(nodePtyFolder, 'prebuilds', platform, 'spawn-helper')).mode;
    expect(mode & 0o111).toBe(0o111);
  });
});
