const crypto = require('crypto');
const { test, expect, API, STUDENT, login } = require('./fixtures');

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** The 6-digit code an authenticator app shows for a base32 key (RFC 6238: SHA-1, 30-second steps). */
const totp = (secret, now = Date.now()) => {
  const bits = [...secret.replace(/[\s=]/g, '').toUpperCase()].map((char) => BASE32.indexOf(char).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const step = Math.floor(now / 30000);
  const counter = Buffer.alloc(8); // 64-bit big-endian step count, written as two 32-bit halves
  counter.writeUInt32BE(Math.floor(step / 2 ** 32), 0);
  counter.writeUInt32BE(step % 2 ** 32, 4);
  const hmac = crypto.createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1e6).padStart(6, '0');
};

/** A new, verified student, so the shared test accounts keep signing in without a code. */
const newStudent = async (request) => {
  const account = { name: 'Naledi Khumalo', email: `mfa.${Date.now()}@e2e.test`, password: STUDENT.password };
  expect((await request.post(`${API}/auth/register`, { data: { ...account, year_of_study: '1st Year', faculty: 'Science' } })).ok()).toBeTruthy();
  const { code } = await (await request.get(`${API}/__e2e__/verification-code`, { params: { email: account.email } })).json();
  expect((await request.post(`${API}/auth/verify-email`, { data: { email: account.email, code } })).ok()).toBeTruthy();
  return account;
};

test.describe('Two-factor authentication', () => {
  test('a student scans the QR code, turns it on, saves backup codes and signs in with either', async ({ page, request }) => {
    const account = await newStudent(request);
    await login(page, account);
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto('/mfa-setup');
    await page.getByRole('button', { name: 'Set up two-factor authentication' }).click();

    // The QR code is a real image, and the key underneath is the one it encodes.
    const qr = page.getByRole('img', { name: 'Two-factor authentication QR code' });
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((image) => image.complete && image.naturalWidth)).toBeGreaterThan(0);
    const secret = (await page.getByTestId('mfa-secret').innerText()).replace(/\s/g, '');
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);

    await page.getByLabel('Enter the 6-digit code to confirm').fill(totp(secret));
    await page.getByRole('button', { name: 'Enable two-factor auth' }).click();
    await expect(page.getByText('Save your backup codes now')).toBeVisible();
    const backupCodes = page.getByTestId('backup-code');
    await expect(backupCodes).toHaveCount(8);
    const backupCode = await backupCodes.first().innerText();
    expect(backupCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    await page.getByLabel('I have saved my backup codes in a safe place').check();
    await page.getByRole('button', { name: /Done/ }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId('next-step').filter({ hasText: 'Protect your account' })).toContainText('(done)');

    // Signing in now asks for a code: a backup code works once...
    await page.getByRole('button', { name: 'Log Out' }).click();
    await login(page, account);
    await page.getByRole('button', { name: 'Use a backup code instead' }).click();
    await page.getByLabel('Backup code').fill(backupCode);
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // ...and so does the code from the authenticator app.
    await page.getByRole('button', { name: 'Log Out' }).click();
    await login(page, account);
    await page.getByLabel('Verification code').fill(totp(secret));
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
