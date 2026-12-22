import { describe, it, expect, vi } from 'vitest';
import { checkTrigger, isAllowedBot } from '../../lib/trigger-check.js';

const BOTS = 'devin-ai-integration[bot],walletconnect-agent[bot]';
const permissions = (map) => vi.fn((actor) => map[actor]);

describe('checkTrigger', () => {
  it.each(['admin', 'write'])('should allow an account with %s', (permission) => {
    const result = checkTrigger(['dev', 'dev'], BOTS, permissions({ dev: permission }));
    expect(result.allowed).toBe(true);
  });

  // A public repository reports "read" for every GitHub account
  it.each(['read', 'none', undefined])('should refuse an account with %s', (permission) => {
    const result = checkTrigger(['outsider', 'outsider'], BOTS, permissions({ outsider: permission }));
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain('outsider');
  });

  it('should refuse when only one of the two accounts has write access', () => {
    const fetch = permissions({ dev: 'write', outsider: 'read' });
    expect(checkTrigger(['outsider', 'dev'], BOTS, fetch).allowed).toBe(false);
    expect(checkTrigger(['dev', 'outsider'], BOTS, fetch).allowed).toBe(false);
  });

  it('should refuse when an account is missing', () => {
    const fetch = permissions({ dev: 'write' });
    expect(checkTrigger([], BOTS, fetch).allowed).toBe(false);
    expect(checkTrigger(['dev', undefined], BOTS, fetch).allowed).toBe(false);
    expect(checkTrigger(['', 'dev'], BOTS, fetch).allowed).toBe(false);
  });

  it('should allow a listed bot without reading its permission', () => {
    const fetch = permissions({});
    const bot = 'devin-ai-integration[bot]';
    expect(checkTrigger([bot, bot], BOTS, fetch).allowed).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('should pass on a failed permission lookup instead of allowing the run', () => {
    const fetch = () => {
      throw new Error('gh CLI exited with code 1');
    };
    expect(() => checkTrigger(['dev', 'dev'], BOTS, fetch)).toThrow('gh CLI');
  });
});

describe('isAllowedBot', () => {
  it('should only match bots on the list', () => {
    expect(isAllowedBot('Devin-AI-Integration[bot]', BOTS)).toBe(true);
    expect(isAllowedBot('other[bot]', BOTS)).toBe(false);
    expect(isAllowedBot('other[bot]', '')).toBe(false);
  });

  it('should not let a person use a bot name or the wildcard', () => {
    expect(isAllowedBot('walletconnect-agent', BOTS)).toBe(false);
    expect(isAllowedBot('outsider', '*')).toBe(false);
    expect(isAllowedBot('other[bot]', '*')).toBe(true);
  });
});
