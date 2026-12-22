/**
 * Decides whether an account may start a review.
 */

/** GitHub reports "maintain" as "write" and "triage" as "read" here. */
const ALLOWED_PERMISSIONS = ['admin', 'write'];

/**
 * @param {string} actor - Login of the account
 * @param {string} allowedBots - Comma-separated bot logins, or '*' for all bots
 * @returns {boolean} Whether the account is a bot the caller allows
 */
export function isAllowedBot(actor, allowedBots) {
  if (!actor.endsWith('[bot]')) return false;
  const allowed = (allowedBots || '')
    .split(',')
    .map((bot) => bot.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes('*') || allowed.includes(actor.toLowerCase());
}

/**
 * @param {string[]} actors - Who started the run, and who re-ran it
 * @param {string} allowedBots - Comma-separated bot logins, or '*' for all bots
 * @param {(actor: string) => string} fetchPermission - Reads an account's repository permission
 * @returns {{ allowed: boolean, reason: string }}
 */
export function checkTrigger(actors, allowedBots, fetchPermission) {
  if (actors.length === 0 || actors.some((actor) => !actor)) {
    return { allowed: false, reason: 'Unknown account' };
  }

  for (const actor of new Set(actors)) {
    if (isAllowedBot(actor, allowedBots)) continue;

    const permission = fetchPermission(actor);
    if (!ALLOWED_PERMISSIONS.includes(permission)) {
      return {
        allowed: false,
        reason: `${actor} needs write access to start a review (has: ${permission || 'none'})`,
      };
    }
  }

  return { allowed: true, reason: 'Started by an account with write access or an allowed bot' };
}
