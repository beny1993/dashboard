// Give node-pty's mac spawn-helpers their exec bit after every install. Without it a mac pane
// starts no shell: every spawn fails with "posix_spawnp failed".
//
// node-pty 1.1.0's tarball ships the prebuilt helpers as 0644, and patches/node-pty@1.1.0.patch sets
// them to 0755. The first install applies the patch, but an install on top of an existing
// node_modules sets the mode back to the tarball's 0644 without rewriting the file, so the patch
// alone holds only until the second `pnpm install`. Each node_modules keeps its own copy of node-pty
// (sideEffectsCache: false), so this chmod changes no other checkout (workflow-decision-3).
//
// build/Release/spawn-helper too: node-pty-built.mjs copies a prebuilt helper there with whatever
// mode it had, and never overwrites it, so one copied at 0644 would stay 0644.
//
// A missing helper is skipped: Windows installs no mac prebuilds, and Linux builds no helper.
import { chmodSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const nodePty = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'node-pty');
const helpers = ['prebuilds/darwin-arm64', 'prebuilds/darwin-x64', 'build/Release'].map((folder) =>
  join(nodePty, folder, 'spawn-helper'),
);
for (const helper of helpers) {
  if (existsSync(helper)) chmodSync(helper, 0o755);
}
