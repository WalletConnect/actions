#!/usr/bin/env node

/**
 * Stop the review unless a trusted account started it.
 *
 * An issue_comment run uses the workflow on the default branch, with the
 * repository's secrets and an OIDC token, whoever wrote the comment. This has
 * to run before any step that reads the pull request.
 *
 * Exits non-zero when the account is not allowed, or when that can't be
 * checked, so the rest of the action never runs. Unlike the other scripts it
 * has no "run directly" guard: skipping the check would let everyone through.
 */

import { ghApi, sanitizeReason } from './lib/github-utils.js';
import { checkTrigger } from './lib/trigger-check.js';

const { GITHUB_REPOSITORY, GITHUB_ACTOR, GITHUB_TRIGGERING_ACTOR, ALLOWED_BOTS } = process.env;

let result;
try {
  result = checkTrigger(
    [GITHUB_ACTOR, GITHUB_TRIGGERING_ACTOR],
    ALLOWED_BOTS,
    (actor) =>
      ghApi(`/repos/${GITHUB_REPOSITORY}/collaborators/${encodeURIComponent(actor)}/permission`)
        ?.permission
  );
} catch (error) {
  result = { allowed: false, reason: error.message };
}

if (!result.allowed) {
  console.log(`::error::Review not started. ${sanitizeReason(result.reason)}`);
  process.exit(1);
}
console.log(result.reason);
