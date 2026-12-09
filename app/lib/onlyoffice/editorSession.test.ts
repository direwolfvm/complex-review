import { describe, it, expect, vi } from 'vitest';
import { sessionAfterDisconnect, sessionKey } from './editorSession';

const session = (key: string | undefined, token = 'signed-1') => ({
  config: { token, ...(key ? { document: { key } } : {}) },
  access: 'edit' as const,
});

describe('the session key of an editor configuration', () => {
  it('is the document key', () => {
    expect(sessionKey(session('rw-14-1-aaaaaaaa'))).toBe('rw-14-1-aaaaaaaa');
  });

  it('is null when the configuration names no document', () => {
    expect(sessionKey(session(undefined))).toBeNull();
    expect(sessionKey({ config: { document: { key: 14 } } })).toBeNull();
  });
});

// Submitting a step ends the editing session: the Document Server disconnects
// everyone, and their editors lock with "The file cannot be accessed right now".
describe('an editor that lost its connection', () => {
  it('reopens with the new session when the server ended the old one', async () => {
    const next = { ...session('rw-14-2-bbbbbbbb', 'signed-2'), access: 'view' as const };
    const request = vi.fn(async () => next);

    expect(await sessionAfterDisconnect(request, 'rw-14-1-aaaaaaaa')).toBe(next);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('is left alone when the connection only blinked and the session is the same', async () => {
    // A new token for the same key: remounting would throw away the editor in use.
    const request = vi.fn(async () => session('rw-14-1-aaaaaaaa', 'signed-again'));

    expect(await sessionAfterDisconnect(request, 'rw-14-1-aaaaaaaa')).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('is left alone when the check itself fails', async () => {
    const request = vi.fn(async () => {
      throw new Error('network down');
    });

    expect(await sessionAfterDisconnect(request, 'rw-14-1-aaaaaaaa')).toBeNull();
  });
});
