/**
 * Browser-side decisions for the editor component. This file is bundled into the page,
 * so it must not import anything that only runs on the server.
 */

/** The ONLYOFFICE session key an editor configuration names, or null if it names none. */
export function sessionKey(session: { config: Record<string, unknown> }): string | null {
  const document = session.config.document as { key?: unknown } | undefined;
  return typeof document?.key === 'string' ? document.key : null;
}

/**
 * What to show after an open editor reports that it lost its connection.
 *
 * Either the network blinked, and the editor reconnects by itself, or the server ended
 * the session (the step was submitted) and the editor on screen is now locked with
 * "The file cannot be accessed right now". The Document Server does not ask the page
 * to refresh in that case, so the page has to find out which it was: a new
 * configuration with a different session key means the session ended.
 *
 * Returns the session to show instead, or null to leave the editor alone: the key is
 * the same, or the question could not be answered. Remounting then would throw away
 * the editor someone is working in.
 */
export async function sessionAfterDisconnect<T extends { config: Record<string, unknown> }>(
  request: () => Promise<T>,
  shownKey: string | null
): Promise<T | null> {
  try {
    const next = await request();
    return sessionKey(next) !== shownKey ? next : null;
  } catch {
    return null;
  }
}
