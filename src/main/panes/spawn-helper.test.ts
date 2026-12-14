import { accessSync, constants } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// node-pty@1.1.0's tarball ships its prebuilt spawn-helper as 0644, and every pty spawn then fails with
// "posix_spawnp failed". patches/node-pty@1.1.0.patch sets the bit (docs/panes/README.md).
const load = createRequire(import.meta.url);

describe.skipIf(process.platform === 'win32')('node-pty spawn-helper', () => {
  it('is executable in the folder node-pty loads its binary from', () => {
    const lib = path.dirname(load.resolve('node-pty'));
    const { loadNativeModule } = load('node-pty/lib/utils') as { loadNativeModule: (name: string) => { dir: string } };
    const helper = path.resolve(lib, loadNativeModule('pty').dir, 'spawn-helper');
    expect(() => accessSync(helper, constants.X_OK)).not.toThrow();
  });
});
