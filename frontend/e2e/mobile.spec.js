const { test, expect, STUDENT, login } = require('./fixtures');

/** How far a page scrolls sideways, in pixels (0 when it fits the screen). */
const sidewaysOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('Mobile', () => {
  test('menu opens with the main links and sign-up call to action', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Mobile' });
    for (const name of ['Find a res', 'Reviews', 'Bursaries', 'Internships']) {
      await expect(menu.getByRole('link', { name, exact: true })).toBeVisible();
    }
    // The map is part of Find a res now, not a separate menu entry.
    await expect(menu.getByRole('link', { name: 'Map', exact: true })).toHaveCount(0);
    await expect(menu.getByRole('link', { name: 'Sign up free' })).toBeVisible();
    await menu.getByRole('link', { name: 'Find a res' }).click();
    await expect(page).toHaveURL(/\/properties$/);
    await expect(menu).toBeHidden();
  });

  test('the map opens full screen with photo cards over it and returns to the list', async ({ page }) => {
    await page.goto('/properties');
    await expect(page.getByTestId('property-card').first()).toBeVisible();
    await expect(page.getByTestId('properties-map')).toHaveCount(0);

    await page.getByRole('button', { name: 'Show map' }).click();
    await expect(page).toHaveURL(/view=map/);
    const layer = page.getByRole('dialog', { name: 'Map of residences' });
    await expect(layer.getByTestId('properties-map')).toBeVisible();
    await expect(layer.getByRole('button', { name: 'Back to the list' })).toBeFocused();
    await expect(page.getByTestId('property-card').first()).toBeHidden();

    // A swipeable strip of photo cards sits over the bottom of the map, one per pinned residence.
    const cards = layer.getByTestId('map-carousel-card');
    await expect(cards).toHaveCount(60);
    await expect(cards.first()).toBeInViewport();

    // Pick a campus without leaving the map.
    const picker = layer.getByLabel('Distance from campus or college');
    await picker.selectOption('uj-dfc');
    await expect(page).toHaveURL(/near=uj-dfc/);
    await expect(picker).toHaveValue('uj-dfc');
    await expect(layer.locator('.oah-campus.is-active')).toHaveCount(1);
    await expect(cards.first().getByTestId('distance-badge')).toBeVisible();

    await layer.getByRole('button', { name: 'Back to the list' }).click();
    await expect(layer).toBeHidden();
    await expect(page.getByTestId('distance-badge').first()).toContainText('to UJ DFC');
  });

  test('tapping a pin brings its photo card into view', async ({ page }) => {
    await page.goto('/properties?view=map&search=Relyant');
    const layer = page.getByRole('dialog', { name: 'Map of residences' });
    const pin = layer.locator('.oah-pin');
    await expect(pin).toHaveCount(1);
    await pin.click();
    await expect(pin).toHaveClass(/is-active/);
    const card = layer.getByTestId('map-carousel-card');
    await expect(card).toHaveClass(/border-brand-600/);
    await expect(card).toContainText('South Point - Relyant');
    await expect(card.locator('img')).toHaveCount(1); // the residence's photo
  });

  test('swiping the photo cards pans the map to that residence without zooming in', async ({ page }) => {
    await page.goto('/properties?view=map');
    const layer = page.getByRole('dialog', { name: 'Map of residences' });
    const cards = layer.getByTestId('map-carousel-card');
    await expect(cards).toHaveCount(60);
    const scale = layer.locator('.leaflet-control-scale-line');
    await expect(scale).toBeVisible();
    const scaleBefore = await scale.innerText();

    await layer.getByRole('list', { name: 'Residences on the map' }).evaluate((strip) => strip.scrollBy({ left: strip.clientWidth * 2 }));
    await expect(layer.locator('[data-testid="map-carousel-card"].border-brand-600')).toHaveCount(1);
    // Its pin lights up, or the cluster it sits in if it shares a spot with others.
    await expect(layer.locator('.oah-pin-wrap.is-active, .oah-cluster-wrap.is-active')).toHaveCount(1);
    await expect(scale).toHaveText(scaleBefore);
  });

  test('secondary filters fold away behind a Filters button', async ({ page }) => {
    await page.goto('/properties');
    const toggle = page.getByRole('button', { name: /^Filters/ });
    await expect(page.getByLabel('Property type')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.getByLabel('Property type').selectOption('apartment');
    await expect(page).toHaveURL(/type=apartment/);
    await expect(toggle).toContainText('1');
    await expect(page.getByRole('heading', { level: 2, name: /propert(y|ies) found/ })).not.toHaveText('62 properties found');
  });

  test('the campus picker filters by distance without sideways scrolling', async ({ page }) => {
    await page.goto('/properties');
    await page.getByLabel('Distance from campus or college').selectOption('uj-dfc');
    await expect(page.getByTestId('distance-badge').first()).toContainText('to UJ DFC');
    await expect(page.getByRole('group', { name: 'Maximum distance' })).toBeVisible();
    // No horizontal page scroll on a phone.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('the sign-in page drops the photo panel and fits the screen', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Why oneApplyHub' })).toBeHidden();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('the main pages fit a small 360 px phone without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const path of ['/', '/properties', '/properties?near=wits-main', '/reviews', '/bursaries', '/opportunities', '/register']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await sidewaysOverflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(1);
    }
  });

  test('on a small phone the dashboard shows each nearby residence’s whole walking time', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await login(page, STUDENT);
    const cards = page.getByRole('region', { name: /^Residences near/ }).getByTestId('map-list-card');
    await expect(cards).toHaveCount(4);
    for (const badge of await cards.getByTestId('distance-badge').all()) {
      // Neither the time nor the distance is cut off with an ellipsis (screen-reader-only text aside).
      const clipped = await badge.evaluate((el) => [...el.querySelectorAll('span:not(.sr-only)')].some((span) => span.scrollWidth > span.clientWidth + 1));
      expect(clipped).toBe(false);
    }
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1);
  });
});
