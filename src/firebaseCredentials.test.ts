import { describe, expect, it } from 'vitest';
import { parseFirebaseServiceAccount } from './firebaseCredentials';

const fakeAccount = {
  type: 'service_account',
  project_id: 'demo-goldencraft',
  client_email: 'firebase-adminsdk@demo-goldencraft.iam.gserviceaccount.com',
  private_key: '-----BEGIN PRIVATE KEY-----\\nFAKE\\n-----END PRIVATE KEY-----\\n',
};

describe('parseFirebaseServiceAccount', () => {
  it('returns null when no credential variable is configured', () => {
    expect(parseFirebaseServiceAccount({})).toBeNull();
  });

  it('parses FIREBASE_SERVICE_ACCOUNT_JSON and unescapes newlines in private_key', () => {
    const parsed = parseFirebaseServiceAccount({
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(fakeAccount),
    });
    expect(parsed?.project_id).toBe('demo-goldencraft');
    expect(parsed?.client_email).toBe(fakeAccount.client_email);
    expect(parsed?.private_key).toContain('\nFAKE\n');
    expect(parsed?.private_key).not.toContain('\\n');
  });

  it('parses FIREBASE_SERVICE_ACCOUNT_BASE64', () => {
    const encoded = Buffer.from(JSON.stringify(fakeAccount), 'utf8').toString('base64');
    const parsed = parseFirebaseServiceAccount({ FIREBASE_SERVICE_ACCOUNT_BASE64: encoded });
    expect(parsed?.project_id).toBe('demo-goldencraft');
    expect(parsed?.private_key).toContain('\nFAKE\n');
  });

  it('prefers FIREBASE_SERVICE_ACCOUNT_JSON over base64 when both are set', () => {
    const other = { ...fakeAccount, project_id: 'from-json' };
    const encoded = Buffer.from(JSON.stringify(fakeAccount), 'utf8').toString('base64');
    const parsed = parseFirebaseServiceAccount({
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(other),
      FIREBASE_SERVICE_ACCOUNT_BASE64: encoded,
    });
    expect(parsed?.project_id).toBe('from-json');
  });

  it('rejects malformed JSON, missing fields and invalid base64 JSON', () => {
    expect(() => parseFirebaseServiceAccount({ FIREBASE_SERVICE_ACCOUNT_JSON: '{bad' })).toThrow(
      /FIREBASE_SERVICE_ACCOUNT_JSON/,
    );
    expect(() =>
      parseFirebaseServiceAccount({
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'x' }),
      }),
    ).toThrow(/client_email/);
    expect(() =>
      parseFirebaseServiceAccount({
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'a@b.c' }),
      }),
    ).toThrow(/private_key/);
    expect(() => parseFirebaseServiceAccount({ FIREBASE_SERVICE_ACCOUNT_BASE64: 'e30=' })).toThrow(
      /client_email/,
    );
  });
});
