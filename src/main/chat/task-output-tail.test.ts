import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { withLastLine } from './task-output-tail';

const notification = (outputFile: string) => ({ type: 'system', subtype: 'task_notification', task_id: 'b', output_file: outputFile, summary: 'x' });

describe('withLastLine', () => {
  it('adds the last line the output file printed, escape codes and trailing blanks gone', () => {
    const file = path.join(temporaryFolder('task-output-tail-'), 'b.output');
    writeFileSync(file, `${'filler\n'.repeat(2000)}merged #635\n\u001b[32mdone\u001b[0m\n\n`);
    expect(withLastLine(notification(file))).toMatchObject({ last_line: 'done' });
  });

  it('leaves the notification as it came when its file is gone or empty', () => {
    const folder = temporaryFolder('task-output-tail-');
    const empty = path.join(folder, 'empty.output');
    writeFileSync(empty, '');
    const gone = notification(path.join(folder, 'gone.output'));
    expect(withLastLine(gone)).toBe(gone);
    const nothing = notification(empty);
    expect(withLastLine(nothing)).toBe(nothing);
  });

  it('leaves any other message alone', () => {
    const started = { type: 'system', subtype: 'task_started', output_file: '/nowhere' };
    expect(withLastLine(started)).toBe(started);
  });
});
