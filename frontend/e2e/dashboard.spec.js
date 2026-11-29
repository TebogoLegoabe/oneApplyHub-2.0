const { test, expect, STUDENT, login } = require('./fixtures');

test.describe('Student dashboard', () => {
  test('next steps show what is done and what is left, with a way to do each one', async ({ page }) => {
    await login(page, STUDENT);
    await expect(page).toHaveURL(/\/dashboard$/);

    const steps = page.getByRole('region', { name: 'Your next steps' });
    const step = (title) => steps.getByTestId('next-step').filter({ hasText: title });
    await expect(steps.getByTestId('next-step')).toHaveCount(5);
    await expect(steps.getByText(/^\d of 5 done$/)).toBeVisible();
    await expect(steps.getByRole('progressbar', { name: 'Next steps completed' })).toBeVisible();

    // The seeded student is verified and has written reviews, but has not turned on two-factor sign-in.
    await expect(step('Verify your email')).toContainText('(done)');
    await expect(step('Review a residence you know')).toContainText('(done)');
    await expect(step('Protect your account')).toContainText('(to do)');
    await step('Protect your account').getByRole('link', { name: 'Turn on' }).click();
    await expect(page).toHaveURL(/\/mfa-setup$/);
  });

  test('residences near the chosen campus, remembered on this device', async ({ page }) => {
    await login(page, STUDENT);
    const nearby = page.getByRole('region', { name: /^Residences near/ });
    // A Wits student starts with Wits Main.
    await expect(nearby.getByRole('heading', { level: 2 })).toHaveText('Residences near Wits Main');
    await expect(nearby.getByTestId('map-list-card')).toHaveCount(4);

    await nearby.getByLabel('Your campus or college').selectOption('uj-apk');
    await expect(nearby.getByRole('heading', { level: 2 })).toHaveText('Residences near UJ APK');
    await expect(nearby.getByTestId('map-list-card')).toHaveCount(4);

    await page.reload();
    await expect(nearby.getByRole('heading', { level: 2 })).toHaveText('Residences near UJ APK');
    await expect(nearby.getByLabel('Your campus or college')).toHaveValue('uj-apk');

    // "See every residence" opens the full list sorted by distance from that campus.
    await nearby.getByRole('link', { name: 'See every residence near UJ APK' }).click();
    await expect(page).toHaveURL(/\/properties\?.*near=uj-apk/);
    await expect(page.getByTestId('distance-badge').first()).toContainText('to UJ APK');
  });

  test('closing soon lists open, dated listings, soonest first', async ({ page }) => {
    // A fixed date, so the check runs against the seeded deadlines rather than today's.
    await page.clock.setFixedTime(new Date('2026-11-28T08:00:00'));
    await login(page, STUDENT);

    const closing = page.getByTestId('closing-soon');
    const items = closing.getByRole('listitem');
    await expect(items.first()).toContainText('Internship Programme 2027–2029');
    await expect(items.first()).toContainText('9 days left');
    await expect(items.first().getByRole('link')).toHaveAttribute('href', /dpsa\.gov\.za/);
    await expect(items.nth(1)).toContainText('PSG Bursary Programme 2027');
    await expect(items.nth(1)).toContainText('22 days left');
    expect(await items.count()).toBeLessThanOrEqual(5);

    // Closed listings and ones without a fixed date are left out.
    await expect(closing).not.toContainText('NSFAS');
    await expect(closing).not.toContainText('GCRA');
    await expect(closing).not.toContainText('Closed');
    await expect(closing).not.toContainText('No fixed deadline');
  });
});
