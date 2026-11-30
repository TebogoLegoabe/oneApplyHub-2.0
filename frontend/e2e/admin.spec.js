const { test, expect, ADMIN, login } = require('./fixtures');

/** The Properties tab pages its table, so narrow it to one residence before using its row. */
const findProperty = async (page, name) => {
  await page.getByLabel('Search properties').fill(name);
  await expect(page.getByText('1 found', { exact: true })).toBeVisible();
};

test.describe('Admin — pin a residence on the map', () => {
  test('an admin places the missing pin, students see distances, then the pin is removed', async ({ page }) => {
    await login(page, ADMIN);
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('button', { name: /^Properties/ }).click();

    // Seed data: the two Campus Central residences without a published address still need pins.
    await expect(page.getByText('2 without a map pin')).toBeVisible();
    await findProperty(page, 'On Empire');
    const row = page.getByRole('row', { name: /Campus Central - On Empire/ });
    await expect(row.getByText('No pin')).toBeVisible();
    await row.getByRole('button', { name: 'Set map location for Campus Central - On Empire' }).click();

    const dialog = page.getByRole('dialog', { name: /Location · Campus Central - On Empire/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save location' })).toBeDisabled();

    // Search the address (OpenStreetMap Nominatim, answered by the test fixture) and pick the result.
    await dialog.getByRole('button', { name: 'Find' }).click();
    await dialog.getByRole('button', { name: /Empire Road, Parktown/ }).click();
    await expect(dialog.getByLabel('Latitude')).toHaveValue('-26.1862');
    await expect(dialog.getByLabel('Longitude')).toHaveValue('28.0335');

    // Fine-tune by clicking the map: the coordinates update.
    const map = dialog.locator('.oah-map');
    await map.click({ position: { x: 120, y: 90 } });
    await expect(dialog.getByLabel('Latitude')).not.toHaveValue('-26.1862');
    await dialog.getByLabel('Latitude').fill('-26.1861');
    await dialog.getByLabel('Longitude').fill('28.0336');

    await dialog.getByRole('button', { name: 'Save location' }).click();
    await expect(page.getByText('Location saved for Campus Central - On Empire.')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(row.getByText('Exact')).toBeVisible();
    await expect(page.getByText('1 without a map pin')).toBeVisible();

    // The public page now shows distances to campus.
    await page.goto('/properties?search=On%20Empire');
    await page.getByRole('link', { name: 'Campus Central - On Empire' }).click();
    await expect(page.getByTestId('campus-row').first()).toBeVisible();
    await expect(page.getByText('Exact (set by our team)')).toBeVisible();

    // Clean up: remove the pin again so the suite is repeatable.
    await page.goto('/admin');
    await page.getByRole('button', { name: /^Properties/ }).click();
    await findProperty(page, 'On Empire');
    await page.getByRole('row', { name: /Campus Central - On Empire/ }).getByRole('button', { name: /Set map location/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove pin' }).click();
    await expect(page.getByText('Map pin removed for Campus Central - On Empire.')).toBeVisible();
    await expect(page.getByRole('row', { name: /Campus Central - On Empire/ }).getByText('No pin')).toBeVisible();
    await expect(page.getByText('2 without a map pin')).toBeVisible();
  });

  test('impossible coordinates cannot be saved', async ({ page }) => {
    await login(page, ADMIN);
    await page.getByRole('button', { name: /^Properties/ }).click();
    await findProperty(page, 'On Empire');
    await page.getByRole('row', { name: /Campus Central - On Empire/ }).getByRole('button', { name: /Set map location/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Latitude').fill('95');
    await dialog.getByLabel('Longitude').fill('28.03');
    // Client-side guard: an impossible latitude keeps Save disabled.
    await expect(dialog.getByRole('button', { name: 'Save location' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });

  test('admins page through every property and can list only the ones missing a pin', async ({ page }) => {
    await login(page, ADMIN);
    await page.getByRole('button', { name: /^Properties/ }).click();
    await expect(page.getByText('62 total', { exact: true })).toBeVisible();
    const rows = page.getByRole('table').getByRole('row');
    const pager = page.getByRole('navigation', { name: 'Property pages' });
    await expect(rows).toHaveCount(25 + 1); // plus the header row
    await expect(pager.getByText('Page 1 of 3', { exact: true })).toBeAttached();

    // 62 properties at 25 a page leaves 12 on the last page.
    await pager.getByRole('button', { name: 'Page 3', exact: true }).click();
    await expect(pager.getByRole('button', { name: 'Page 3', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(rows).toHaveCount(12 + 1);

    // The filter goes back to the first page and shows only residences without a pin.
    await page.getByRole('button', { name: 'Missing a map pin' }).click();
    await expect(page.getByText('2 found', { exact: true })).toBeVisible();
    await expect(rows).toHaveCount(2 + 1);
    await expect(pager).toBeHidden();
    for (const row of await rows.all()) if (!(await row.getByRole('columnheader').count())) await expect(row.getByText('No pin')).toBeVisible();
    await expect(page.getByText('2 without a map pin')).toBeVisible();

    // Street-level pins can be listed too, so they can be moved onto the building.
    await page.getByRole('button', { name: 'Approximate pin' }).click();
    await expect(page.getByText(/^\d+ approximate pins$/)).toBeVisible();
    await expect(rows.nth(1)).toContainText('Street (approx.)');
    await expect(rows.nth(1)).not.toContainText('No pin');
  });
});
