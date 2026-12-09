import { describe, it, expect } from 'vitest';
import { onlyOfficeSettings } from './service';

const JWT = 'jwt-secret-for-tests-only-0123456789abcdef';
const LINK = 'link-secret-for-tests-only-0123456789abc';
const base = {
  NODE_ENV: 'test',
  ONLYOFFICE_PUBLIC_URL: 'https://ds.example.test',
  ONLYOFFICE_LINK_SECRET: LINK,
  NEXT_PUBLIC_APP_BASE_URL: 'https://app.example.test',
} as NodeJS.ProcessEnv;

const vcap = (credentials: Record<string, string>) =>
  JSON.stringify({ 'user-provided': [{ name: 'other', credentials: {} }, { name: 'onlyoffice-demo-secrets', credentials }] });

describe('onlyOfficeSettings', () => {
  it('is null when no Document Server is configured', () => {
    expect(onlyOfficeSettings({ NODE_ENV: 'test' } as NodeJS.ProcessEnv)).toBeNull();
  });

  it("takes the JWT secret from the Document Server's own bound service", () => {
    const settings = onlyOfficeSettings({ ...base, VCAP_SERVICES: vcap({ jwt_secret: JWT, link_secret: 'the-demo-apps-own-link-secret-000000' }) });

    expect(settings?.jwtSecret).toBe(JWT);
    // The bound service also carries the demo app's link secret. Ours is separate and
    // must never be taken from there.
    expect(settings?.linkSecret).toBe(LINK);
  });

  it('refuses a Document Server URL with no JWT secret', () => {
    expect(() => onlyOfficeSettings(base)).toThrow('JWT secret');
  });

  it('refuses to run without its own link secret', () => {
    expect(() => onlyOfficeSettings({ ...base, ONLYOFFICE_JWT_SECRET: JWT, ONLYOFFICE_LINK_SECRET: '' })).toThrow('ONLYOFFICE_LINK_SECRET');
  });

  it('lets a containerised Document Server reach the app at a different address', () => {
    const settings = onlyOfficeSettings({ ...base, ONLYOFFICE_JWT_SECRET: JWT, ONLYOFFICE_APP_URL: 'http://host.docker.internal:3000' });
    expect(settings?.appPublicUrl).toBe('http://host.docker.internal:3000');
  });
});

describe('findDocumentServices', () => {
  it('treats a broken configuration as no editor rather than failing the request', async () => {
    const { findDocumentServices } = await import('./service');
    const original = { ...process.env };
    const errors: unknown[] = [];
    const consoleError = console.error;
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      process.env.ONLYOFFICE_PUBLIC_URL = 'https://ds.example.test';
      delete process.env.ONLYOFFICE_JWT_SECRET;
      delete process.env.VCAP_SERVICES;

      expect(findDocumentServices()).toBeNull();
      expect(errors.length).toBe(1);
    } finally {
      console.error = consoleError;
      process.env = original;
    }
  });
});
