import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const actionYml = fs.readFileSync(path.join(__dirname, '..', '..', 'action.yml'), 'utf8');

/**
 * Guards for the composite action definition.
 *
 * GITHUB_ENV sets variables for every later step of the job. Text derived
 * from a pull request (file names, the review prompt) written there let a
 * crafted file name set BASH_ENV and HTTPS_PROXY for the whole job. Values
 * are passed between steps as step outputs instead.
 */
describe('action.yml', () => {
  it('should never write to GITHUB_ENV', () => {
    const writes = actionYml
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .filter((line) => /GITHUB_ENV/.test(line));
    expect(writes).toEqual([]);
  });

  it('should not read values back from the job environment', () => {
    expect(actionYml).not.toMatch(/\$\{\{\s*env\.REVIEW_PROMPT\s*\}\}/);
  });

  it('should not interpolate caller inputs into shell scripts', () => {
    for (const name of ['custom_prompt', 'project_context', 'timeout_minutes']) {
      const inShell = actionYml
        .split('\n')
        .filter((line) => line.includes(`inputs.${name}`))
        .filter((line) => !/^\s+[A-Z_]+: \$\{\{ inputs\.[a-z_]+ \}\}$/.test(line));
      expect(inShell, name).toEqual([]);
    }
  });

  it('should write step outputs with a random heredoc delimiter', () => {
    expect(actionYml).not.toMatch(/<<EOF/);
    const delimiters = actionYml.match(/DELIMITER="ghadelim_\$\(head -c 16 \/dev\/urandom/g) || [];
    expect(delimiters.length).toBe(4);
  });

  it('should pin claude-code-action to a full commit SHA', () => {
    const uses = actionYml.match(/uses: anthropics\/claude-code-action@(\S+)/);
    expect(uses).not.toBeNull();
    expect(uses[1]).toMatch(/^[0-9a-f]{40}$/);
  });
});
