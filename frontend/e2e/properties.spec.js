const { test, expect, cardDistances } = require('./fixtures');

const resultHeading = (page) => page.getByRole('heading', { level: 2, name: /propert(y|ies) found|Loading properties/ });
const distanceFrom = (page) => page.getByLabel('Distance from campus or college');

test.describe('Find accommodation — list and filters', () => {
  test('lists every approved residence with pagination', async ({ page }) => {
    await page.goto('/properties');
    await expect(resultHeading(page)).toHaveText('62 properties found');
    await expect(page.getByTestId('property-card')).toHaveCount(12);

    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByText('Page 2 of 6', { exact: true })).toBeVisible();
    await expect(page.getByTestId('property-card')).toHaveCount(12);
  });

  test('search narrows results and is kept in the URL', async ({ page }) => {
    await page.goto('/properties');
    await page.getByLabel('Search by name or location').fill('Juta');
    await expect(page).toHaveURL(/search=Juta/);
    await expect(resultHeading(page)).toHaveText(/^\d+ propert(y|ies) found$/);
    await expect(resultHeading(page)).not.toHaveText('62 properties found');
    for (const text of await page.getByTestId('property-card').allInnerTexts()) expect(text).toMatch(/juta/i);

    // Removable filter pill clears it again.
    await page.getByRole('button', { name: /Remove filter: “Juta”/ }).click();
    await expect(resultHeading(page)).toHaveText('62 properties found');
  });

  test('distance from a campus sorts nearest first and the radius limits results', async ({ page }) => {
    await page.goto('/properties');
    await distanceFrom(page).selectOption('wits-main');
    await expect(page).toHaveURL(/near=wits-main/);
    await expect(page.getByTestId('distance-badge').first()).toContainText('to Wits Main');
    let distances = await cardDistances(page);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(distances[0]).toBeLessThan(0.5);

    const radius = page.getByRole('group', { name: 'Maximum distance' });
    await radius.getByRole('button', { name: '1 km', exact: true }).click();
    await expect(resultHeading(page)).toHaveText(/found within 1 km of Wits Main Campus/);
    distances = await cardDistances(page);
    expect(Math.max(...distances)).toBeLessThanOrEqual(1);

    await page.getByRole('button', { name: 'Remove filter: Within 1 km' }).click();
    await expect(page).not.toHaveURL(/max_km/);
    await distanceFrom(page).selectOption('');
    await expect(page).not.toHaveURL(/near=/);
    // Without a chosen campus, each card measures to its own nearest campus again.
    await expect(page.getByTestId('distance-badge').filter({ hasNotText: 'to Wits Main' }).first()).toBeVisible();
    await expect(resultHeading(page)).toHaveText('62 properties found');
  });

  test('Braamfontein colleges work as a starting point too', async ({ page }) => {
    await page.goto('/properties');
    await distanceFrom(page).selectOption('rosebank-college');
    await expect(page).toHaveURL(/near=rosebank-college/);
    await expect(page.getByTestId('distance-badge').first()).toContainText('to Rosebank College');
    const distances = await cardDistances(page);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(distances[0]).toBeLessThan(1);
    // A college serves everyone, so no university filter is added.
    await expect(resultHeading(page)).toHaveText('62 properties found');
  });

  test('sorting by price works both ways', async ({ page }) => {
    await page.goto('/properties');
    const prices = async () => (await page.getByTestId('property-card').allInnerTexts())
      .map((text) => Number((text.match(/R(\d[\d\s ]*)/) || [])[1]?.replace(/\D/g, '')));

    await page.getByLabel('Sort by').selectOption('price_asc');
    await expect(page).toHaveURL(/sort=price_asc/);
    await expect(page.getByTestId('property-card').first()).toContainText('R2'); // cheapest seed starts at R2 500
    const ascending = await prices();
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));

    await page.getByLabel('Sort by').selectOption('price_desc');
    await expect(page).toHaveURL(/sort=price_desc/);
    await expect(page.getByTestId('property-card').first()).not.toContainText('R2 500');
  });

  test('NSFAS filter shows only accredited residences', async ({ page }) => {
    await page.goto('/properties');
    await page.getByRole('button', { name: 'NSFAS only' }).click();
    await expect(page).toHaveURL(/nsfas=1/);
    await expect(resultHeading(page)).toHaveText('12 properties found');
    const cards = page.getByTestId('property-card');
    await expect(cards).toHaveCount(12);
    for (const card of await cards.all()) await expect(card.getByTestId('nsfas-badge')).toHaveText('NSFAS accredited');
  });

  test('only residences confirmed as NSFAS accredited carry a badge', async ({ page }) => {
    await page.goto('/properties');
    const cards = page.getByTestId('property-card');
    await expect(cards).toHaveCount(12);
    // An unticked flag usually means "not confirmed yet", so no card claims a residence isn't accredited.
    await expect(page.getByText(/not (nsfas )?accredited/i)).toHaveCount(0);
    for (const badge of await cards.getByTestId('nsfas-badge').all()) await expect(badge).toHaveText('NSFAS accredited');
  });

  test('empty results offer to clear filters', async ({ page }) => {
    await page.goto('/properties?max_price=100');
    await expect(page.getByText('No properties match your filters')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).last().click();
    await expect(resultHeading(page)).toHaveText('62 properties found');
  });
});

test.describe('Find accommodation — map', () => {
  const mapDialog = (page) => page.getByRole('dialog', { name: 'Map of residences' });
  const resultsPanel = (page) => mapDialog(page).getByRole('complementary', { name: 'Residences in this map area' });

  test('the map opens full screen with a results panel beside it, like booking sites', async ({ page }) => {
    await page.goto('/properties');
    await expect(page.getByTestId('property-card').first()).toBeVisible();
    await expect(page.getByTestId('properties-map')).toHaveCount(0);

    await page.getByRole('group', { name: 'Layout' }).getByRole('button', { name: 'Map' }).click();
    await expect(page).toHaveURL(/view=map/);
    const dialog = mapDialog(page);
    await expect(dialog.getByTestId('properties-map')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Back to the list' })).toBeFocused();

    // Every pinned residence fits the first view, so the panel lists all 60 (2 have no pin yet).
    const panel = resultsPanel(page);
    await expect(panel.getByRole('heading', { level: 2 })).toHaveText('60 residences in this map area');
    await expect(panel.getByTestId('map-list-card')).toHaveCount(60);
    await expect(panel.getByText('60 on the map', { exact: false })).toBeVisible();

    await dialog.getByRole('button', { name: 'Back to the list' }).click();
    await expect(page).not.toHaveURL(/view=/);
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('property-card').first()).toBeVisible();
  });

  test('the results panel follows the map as you zoom in', async ({ page }) => {
    await page.goto('/properties?view=map');
    const heading = resultsPanel(page).getByRole('heading', { level: 2 });
    await expect(heading).toHaveText('60 residences in this map area');

    const map = mapDialog(page).getByTestId('properties-map');
    await map.getByRole('button', { name: 'Zoom in' }).click();
    await map.getByRole('button', { name: 'Zoom in' }).click();
    await expect(heading).not.toHaveText('60 residences in this map area');
    // The zoom animates, so compare the heading and the cards once the panel has caught up.
    await expect.poll(async () => {
      const count = Number(((await heading.innerText()).match(/^\d+/) || [])[0]);
      return count > 0 && count < 60 && count === await resultsPanel(page).getByTestId('map-list-card').count();
    }).toBe(true);
  });

  test('map view shows clustered pins plus campus and college markers', async ({ page }) => {
    await page.goto('/properties?view=map');
    const map = mapDialog(page).getByTestId('properties-map');
    await expect(map).toBeVisible();
    await expect(map.locator('.oah-pin, .oah-cluster').first()).toBeVisible();
    // 7 university campuses + 5 Braamfontein/Parktown colleges.
    await expect(map.locator('.oah-campus')).toHaveCount(12);
    await expect(map.locator('.oah-campus--college')).toHaveCount(5);
    await expect(map.getByText(/2 without a map pin yet/)).toBeVisible();
  });

  test('the old split link still opens the map view', async ({ page }) => {
    await page.goto('/properties?view=split');
    await expect(mapDialog(page).getByTestId('properties-map')).toBeVisible();
    await expect(resultsPanel(page).getByTestId('map-list-card').first()).toBeVisible();
  });

  test('residences in the same building spiderfy apart instead of stacking', async ({ page }) => {
    // Thutong and The Verge 2 are both at 22 Jorissen Street, so they share one pin.
    await page.goto('/properties?view=map&search=22%20Jorissen');
    await expect(resultsPanel(page).getByRole('heading', { level: 2 })).toHaveText('2 residences in this map area');
    const map = mapDialog(page).getByTestId('properties-map');
    const cluster = map.locator('.oah-cluster');
    await expect(cluster).toHaveCount(1);
    await expect(cluster).toHaveText('2');
    await cluster.click();
    await expect(map.locator('.oah-pin')).toHaveCount(2);
    await map.locator('.oah-pin').first().click();
    await expect(page.getByTestId('map-preview-card')).toContainText(/Thutong|The Verge 2/);
  });

  test('Juta Street residences sit on their own buildings, not one shared point', async ({ page }) => {
    await page.goto('/properties?view=map&search=Juta');
    await expect(resultsPanel(page).getByRole('heading', { level: 2 })).toHaveText('5 residences in this map area');
    const map = mapDialog(page).getByTestId('properties-map');
    // When all five shared one street-midpoint pin, the map only ever showed a single "5"
    // cluster. Now they are spread over their own buildings, so the fitted map shows more
    // than one marker (polled, because the map fits and re-clusters after loading).
    await expect.poll(() => map.locator('.oah-pin, .oah-cluster').count()).toBeGreaterThan(1);
  });

  test('a pin opens a card with the photo on top that links to the residence', async ({ page }) => {
    await page.goto('/properties?view=map&search=Relyant');
    const pin = mapDialog(page).getByTestId('properties-map').locator('.oah-pin');
    await expect(pin).toHaveCount(1);
    await pin.click();
    const preview = page.getByTestId('map-preview-card');
    await expect(preview).toContainText('South Point - Relyant');
    await expect(preview).toContainText(/R5[\s ]260/);

    // The photo spans the top of the card.
    const photo = preview.locator('img');
    await expect(photo).toHaveCount(1);
    const [card, image] = [await preview.boundingBox(), await photo.boundingBox()];
    expect(Math.abs(image.y - card.y)).toBeLessThan(2);
    expect(Math.abs(image.width - card.width)).toBeLessThan(2);

    // Its card in the results panel is highlighted too.
    await expect(resultsPanel(page).getByTestId('map-list-card')).toHaveClass(/border-brand-600/);

    await preview.getByRole('link', { name: 'View residence' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'South Point - Relyant' })).toBeVisible();
  });

  test('clicking a pin scrolls its card into view in the results panel', async ({ page }) => {
    await page.goto('/properties?view=map&near=wits-main&max_km=2');
    const panel = resultsPanel(page);
    await expect(panel.getByTestId('map-list-card').first()).toBeVisible();
    const names = (await panel.getByTestId('map-list-card').locator('h3').allInnerTexts()).map((name) => name.trim());

    // Of the pins on screen (clustered ones aren't) and not covered by a neighbour, pick the
    // one whose card is furthest down the list.
    const titles = await mapDialog(page).locator('.oah-pin-wrap').evaluateAll((pins) => pins
      .filter((pin) => {
        const box = pin.firstElementChild.getBoundingClientRect();
        return pin.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      })
      .map((pin) => pin.getAttribute('title')));
    let target = null;
    let targetIndex = -1;
    for (const title of titles) {
      const index = names.findIndex((name) => title?.startsWith(`${name},`));
      if (index > targetIndex) { targetIndex = index; target = title; }
    }
    expect(targetIndex).toBeGreaterThan(4);

    // The marker wrapper is zero-sized; the visible pin is its child.
    await mapDialog(page).locator(`.oah-pin-wrap[title="${target}"] .oah-pin`).click();
    const card = panel.getByTestId('map-list-card').filter({ hasText: names[targetIndex] });
    await expect(card).toHaveClass(/border-brand-600/);
    await expect(card).toBeInViewport();
  });

  test('hovering a card in the results panel highlights its pin', async ({ page }) => {
    await page.goto('/properties?view=map&search=Relyant');
    const pin = mapDialog(page).getByTestId('properties-map').locator('.oah-pin');
    await expect(pin).toHaveCount(1);
    await resultsPanel(page).getByTestId('map-list-card').hover();
    await expect(pin).toHaveClass(/is-active/);
    await page.mouse.move(700, 5);
    await expect(pin).not.toHaveClass(/is-active/);
  });

  test('Escape closes the photo card first, then the map', async ({ page }) => {
    await page.goto('/properties?view=map&search=Relyant');
    const dialog = mapDialog(page);
    await dialog.getByTestId('properties-map').locator('.oah-pin').click();
    const preview = page.getByTestId('map-preview-card');
    await expect(preview).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).not.toHaveURL(/view=/);
  });
});

test.describe('Near me', () => {
  test.use({ geolocation: { latitude: -26.1946, longitude: 28.0348 }, permissions: ['geolocation'] });

  test('sorts by distance from the student without putting their location in the URL', async ({ page }) => {
    await page.goto('/properties');
    const request = page.waitForRequest((req) => req.url().includes('/api/properties?') && req.url().includes('near_lat=-26.1946'));
    await page.getByRole('button', { name: /near me/i }).click();
    await request;
    await expect(page).toHaveURL(/near=me/);
    await expect(page.getByTestId('distance-badge').first()).toContainText('to you');
    const distances = await cardDistances(page);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(page.url()).not.toContain('-26.19');
  });
});
