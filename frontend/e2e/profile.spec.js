const { test, expect, API, STUDENT, login } = require('./fixtures');

// 1x1 PNG for the profile photo upload.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const openProfile = async (page) => {
  await login(page, STUDENT);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Your profile' })).toBeVisible();
};

const section = (page, name) => page.getByRole('region', { name, exact: true });

test.describe('Profile', () => {
  test("shows the student's details, reviews, application and security at a glance", async ({ page }) => {
    await openProfile(page);

    const identity = section(page, 'Thandi Nkosi');
    await expect(identity).toContainText(STUDENT.email);
    await expect(identity).toContainText('Verified email');
    await expect(identity).toContainText('Wits University');

    const details = section(page, 'Personal details');
    await expect(details.getByLabel('Full name')).toHaveValue('Thandi Nkosi');
    await expect(details.getByLabel('Study level')).toHaveValue('2nd Year');
    await expect(details.getByLabel('Faculty or field')).toHaveValue('Science');
    await expect(details.getByLabel('Email address')).toHaveAttribute('readonly', '');
    await expect(details.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    // Thandi reviewed Braamfontein Gate (5 stars) and Rennie House (4 stars); both are published.
    const reviews = section(page, 'Your reviews');
    await expect(reviews.getByTestId('my-review')).toHaveCount(2);
    await expect(reviews.getByText('Published', { exact: true })).toHaveCount(2);
    await expect(reviews).toContainText('4.5 / 5');
    await reviews.getByRole('link', { name: 'Braamfontein Gate' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Braamfontein Gate' })).toBeVisible();
    await page.goBack();

    await expect(section(page, 'Your application').getByRole('link', { name: 'Start your application' })).toBeVisible();
    const security = section(page, 'Account security');
    await expect(security).toContainText('Verified');
    await expect(security.getByRole('link', { name: 'Turn on' })).toHaveAttribute('href', '/mfa-setup');
  });

  test('a student updates their details and sees them everywhere', async ({ page }) => {
    await openProfile(page);
    const details = section(page, 'Personal details');

    await details.getByLabel('Full name').fill('Thandi Zanele Nkosi');
    await details.getByLabel('Study level').selectOption('3rd Year');
    await details.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your details are saved.')).toBeVisible();
    // The sidebar picks up the new name straight away, and it survives a reload.
    await expect(page.getByRole('link', { name: /Thandi Zanele Nkosi/ }).first()).toBeVisible();
    await page.reload();
    await expect(details.getByLabel('Full name')).toHaveValue('Thandi Zanele Nkosi');
    await expect(details.getByLabel('Study level')).toHaveValue('3rd Year');

    // A one-letter name is refused before anything is sent.
    await details.getByLabel('Full name').fill('T');
    await details.getByRole('button', { name: 'Save changes' }).click();
    await expect(details.getByText('Enter your full name.')).toBeVisible();

    // Put the seeded student back for the rest of the suite.
    await details.getByLabel('Full name').fill('Thandi Nkosi');
    await details.getByLabel('Study level').selectOption('2nd Year');
    await details.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your details are saved.')).toBeVisible();
    await expect(details.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  test('a student changes their password and signs in with the new one', async ({ page, request }) => {
    // Derived at runtime (not a literal) so secret scanners don't mistake it for a credential.
    const newPassword = `${STUDENT.password}-new`;
    try {
      await openProfile(page);
      const form = section(page, 'Password');

      await form.getByLabel('Current password').fill(STUDENT.password);
      await form.getByLabel('New password', { exact: true }).fill(newPassword);
      await form.getByLabel('Confirm new password').fill(`${newPassword}-typo`);
      await form.getByRole('button', { name: 'Update password' }).click();
      await expect(form.getByText('The new passwords don’t match.')).toBeVisible();

      await form.getByLabel('Confirm new password').fill(newPassword);
      await form.getByRole('button', { name: 'Update password' }).click();
      await expect(page.getByText('Your password is updated.')).toBeVisible();
      await expect(form.getByLabel('Current password')).toHaveValue('');

      // Sign out, then back in with the new password (the app may return to the profile page).
      await page.getByRole('button', { name: 'Log Out' }).click();
      await login(page, { email: STUDENT.email, password: newPassword });
      await expect(page).toHaveURL(/\/(dashboard|profile)$/);
      await page.goto('/profile');
      await form.getByLabel('Current password').fill(newPassword);
      await form.getByLabel('New password', { exact: true }).fill(STUDENT.password);
      await form.getByLabel('Confirm new password').fill(STUDENT.password);
      await form.getByRole('button', { name: 'Update password' }).click();
      await expect(page.getByText('Your password is updated.')).toBeVisible();
    } finally {
      // Always put the seeded password back, even if a step above failed, so later tests can sign in.
      const signIn = await request.post(`${API}/auth/login`, { data: { email: STUDENT.email, password: newPassword } });
      if (signIn.ok()) {
        const { access_token: token } = await signIn.json();
        await request.post(`${API}/auth/change-password`, {
          data: { current_password: newPassword, new_password: STUDENT.password },
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    }
  });

  test('a student adds and removes a profile photo', async ({ page }) => {
    await openProfile(page);
    const identity = section(page, 'Thandi Nkosi');

    await page.locator('input[type="file"]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('Profile photo updated.')).toBeVisible();
    await expect(identity.locator('img')).toHaveAttribute('src', /^data:image\/png;base64,/);

    await identity.getByRole('button', { name: 'Remove photo' }).click();
    await expect(page.getByText('Profile photo removed.')).toBeVisible();
    await expect(identity.locator('img')).toHaveCount(0);
  });
});
