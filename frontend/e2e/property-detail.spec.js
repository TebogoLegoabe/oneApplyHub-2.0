const { test, expect, API } = require('./fixtures');

const propertyId = async (request, name) => {
  const response = await request.get(`${API}/properties`, { params: { search: name, per_page: 50 } });
  const { properties } = await response.json();
  const match = properties.find((property) => property.name === name);
  if (!match) throw new Error(`No seeded property named ${name}`);
  return match.id;
};

test.describe('Property detail — how far is it?', () => {
  test('lists campuses nearest first, by group, and draws the exact walking route', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Braamfontein Gate')}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Braamfontein Gate' })).toBeVisible();

    const section = page.getByRole('region', { name: 'How far is it from campus?' });
    const rows = section.getByTestId('campus-row');
    // Serves both universities: the Wits tab opens first and Wits Main is closest.
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText('Wits Main Campus');
    await expect(rows.first()).toContainText(/\d+ min/);

    const map = section.getByTestId('property-location-map');
    await expect(map.locator('.oah-home')).toBeVisible();
    await expect(map.locator('.oah-campus')).toHaveCount(3);

    await rows.first().getByRole('button', { name: 'Exact walking route' }).click();
    await expect(rows.first().getByTestId('route-result')).toContainText(/Walking route: [\d.]+ (km|m) · \d+ min/);
    await expect(map.locator('path.leaflet-interactive')).toHaveCount(2); // white casing + blue route
    expect(page.external.routes).toBe(1);

    await expect(rows.first().getByRole('link', { name: /Directions/ })).toHaveAttribute('href', /openstreetmap\.org\/directions\?engine=fossgis_osrm_foot&route=/);

    await section.getByRole('button', { name: 'UJ', exact: true }).click();
    await expect(rows).toHaveCount(4);
    for (const text of await rows.allInnerTexts()) expect(text).toMatch(/^UJ /);

    // Braamfontein colleges get their own tab, with their own markers.
    await section.getByRole('button', { name: 'Colleges', exact: true }).click();
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toContainText(/\d+ min/);
    await expect(map.locator('.oah-campus--college')).toHaveCount(5);

    await section.getByRole('button', { name: 'All', exact: true }).click();
    await expect(rows).toHaveCount(12);
  });

  test('quick distance badges and amenities show in the summary', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Campus Africa - Rennie House')}`);
    const summary = page.getByLabel('Distance to nearest campuses');
    await expect(summary.getByTestId('distance-badge').first()).toContainText(/to Wits (Main|Education|Medical)/);
    await expect(page.getByRole('heading', { name: 'Amenities & features' })).toBeVisible();
    await expect(page.getByText('Building (OpenStreetMap)')).toBeVisible();
  });

  test('street-level pins are flagged as approximate', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Nota Bene')}`);
    await expect(page.getByText(/The pin is placed on the street, not the exact building/)).toBeVisible();
    await expect(page.getByText('Approximate (street level)')).toBeVisible();
  });

  test('a residence without a pin explains the location is coming', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Campus Central - On Empire')}`);
    await expect(page.getByText('Map location coming soon')).toBeVisible();
    await expect(page.getByTestId('property-location-map')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Search the address/ })).toHaveAttribute('href', /openstreetmap\.org\/search\?query=Parktown%2C%20Johannesburg/);
  });

  test('nearby residences are listed with distances and link to each other', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Braamfontein Gate')}`);
    const nearby = page.getByRole('region', { name: 'Other residences close by' });
    const cards = nearby.getByTestId('nearby-card');
    await expect(cards).toHaveCount(6);
    await expect(cards.first()).toContainText(/away · \d+ min walk/);
    const name = (await cards.first().locator('p').first().innerText()).trim();
    await cards.first().click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  });

  test('reviews show and helpful votes ask signed-out visitors to sign in', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Braamfontein Gate')}`);
    const reviews = page.getByRole('region', { name: 'Student reviews' });
    await expect(reviews.getByText(/Five minutes to class/)).toBeVisible();
    await reviews.getByRole('button', { name: /^Helpful · \d+/ }).first().click();
    await expect(page.getByText('Sign in to mark reviews as helpful.')).toBeVisible();
  });

  test('a residence shows its review summary and the reviews can be sorted', async ({ page, request }) => {
    await page.goto(`/properties/${await propertyId(request, 'Braamfontein Gate')}`);
    const reviews = page.getByRole('region', { name: 'Student reviews' });
    // Seeded: a 5-star and a 4-star review, both recommending the residence.
    const summary = reviews.getByRole('region', { name: 'Overall rating' });
    await expect(summary).toContainText('From 2 student reviews');
    await expect(summary).toContainText('100% would recommend');
    await expect(reviews.getByText('Showing 1–2 of 2')).toBeVisible();

    const cards = reviews.getByTestId('review-card');
    await expect(cards).toHaveCount(2);
    await reviews.getByLabel('Sort reviews').selectOption('highest');
    await expect(cards.first()).toContainText('Five minutes to class');
    await reviews.getByLabel('Sort reviews').selectOption('lowest');
    await expect(cards.first()).toContainText('Good value for Braamfontein');
    await reviews.getByLabel('Sort reviews').selectOption('helpful');
    await expect(cards.first()).toContainText('Good value for Braamfontein');
  });

  test('NSFAS accreditation shows only when it is confirmed', async ({ page, request }) => {
    const { properties } = await (await request.get(`${API}/properties`, { params: { per_page: 50 } })).json();

    const accredited = properties.find((property) => property.nsfas_accredited);
    await page.goto(`/properties/${accredited.id}`);
    await expect(page.getByTestId('nsfas-badge')).toHaveText('NSFAS accredited');
    await expect(page.getByRole('complementary', { name: 'Pricing and contact' })).toContainText('NSFAS accredited');

    // An unticked flag usually means "not confirmed yet", so the page makes no claim either way.
    const unconfirmed = properties.find((property) => !property.nsfas_accredited);
    await page.goto(`/properties/${unconfirmed.id}`);
    await expect(page.getByRole('heading', { level: 1, name: unconfirmed.name })).toBeVisible();
    await expect(page.getByTestId('nsfas-badge')).toHaveCount(0);
    await expect(page.getByText(/not (nsfas )?accredited/i)).toHaveCount(0);
  });

  test('contact details can be copied', async ({ page, request, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(`/properties/${await propertyId(request, 'Braamfontein Gate')}`);
    await page.getByRole('button', { name: 'Copy contact' }).click();
    await expect(page.getByText('Contact details copied to clipboard.')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('Smit Street');
  });

  test('an unknown property shows a friendly not-found state', async ({ page }) => {
    await page.goto('/properties/999999');
    await expect(page.getByText('Property not found')).toBeVisible();
    await page.getByRole('link', { name: 'Back to properties' }).click();
    await expect(page).toHaveURL(/\/properties$/);
  });
});
