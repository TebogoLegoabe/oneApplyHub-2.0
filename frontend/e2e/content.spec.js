const { test, expect, API } = require('./fixtures');

test.describe('Reviews, bursaries and internships', () => {
  test('reviews page lists approved reviews with filters', async ({ page }) => {
    await page.goto('/reviews');
    await expect(page.getByRole('heading', { level: 1, name: 'Accommodation reviews' })).toBeVisible();
    await expect(page.getByText('4 reviews found')).toBeVisible();
    await expect(page.getByText(/Five minutes to class/)).toBeVisible();

    await page.getByLabel('Minimum rating').selectOption('4');
    await expect(page.getByText('3 reviews found')).toBeVisible();
    await expect(page.getByText(/noisy on weekends/)).toBeHidden();
  });

  test('the reviews summary shows the overall score, star spread and category scores', async ({ page }) => {
    await page.goto('/reviews');
    // Seeded ratings: 5, 4, 4 and 3 stars; three of the four recommend their residence.
    const summary = page.getByRole('region', { name: 'Overall rating' });
    await expect(summary).toContainText('4.0');
    await expect(summary).toContainText('Very good');
    await expect(summary).toContainText('From 4 verified reviews');
    await expect(summary).toContainText('75% would recommend');
    await expect(summary.getByText('4 stars: 2 reviews')).toBeAttached();
    // Category averages, e.g. location (5 + 4 + 5 + 4) / 4.
    await expect(summary.locator('dt', { hasText: 'Location' }).locator('xpath=following-sibling::dd')).toHaveText('4.5');

    // The star filter narrows the list but the summary still covers every review.
    await page.getByLabel('Minimum rating').selectOption('4');
    await expect(page.getByText('3 reviews found')).toBeVisible();
    await expect(summary).toContainText('From 4 verified reviews');
  });

  test('reviews can be sorted by rating or helpfulness, and the view is kept in the URL', async ({ page }) => {
    await page.goto('/reviews');
    const cards = page.getByTestId('review-card');
    await expect(cards).toHaveCount(4);
    const sort = page.getByLabel('Sort reviews');

    await sort.selectOption('highest');
    await expect(page).toHaveURL(/sort=highest/);
    await expect(cards.first()).toContainText('Five minutes to class');
    await sort.selectOption('lowest');
    await expect(cards.first()).toContainText('noisy on weekends');
    await sort.selectOption('helpful');
    await expect(cards.first()).toContainText('Good value for Braamfontein');

    await page.reload();
    await expect(sort).toHaveValue('helpful');
    await expect(cards.first()).toContainText('Good value for Braamfontein');
  });

  test('each review shows its category scores, what worked, what did not, and the residence', async ({ page }) => {
    await page.goto('/reviews?sort=highest');
    const card = page.getByTestId('review-card').first();
    await expect(card).toContainText('Five minutes to class');
    await expect(card.getByRole('list', { name: 'Category scores' })).toContainText(/Safety\s*5/);
    await expect(card).toContainText('What worked well');
    await expect(card).toContainText('Close to campus');
    await expect(card).toContainText('Lifts can be slow');
    await expect(card).toContainText('Recommends this residence');
    await card.getByRole('link', { name: /Braamfontein Gate/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Braamfontein Gate' })).toBeVisible();
  });

  test('bursary hub searches, filters by field and switches to internships', async ({ page }) => {
    await page.goto('/bursaries');
    await expect(page.getByRole('heading', { level: 1, name: 'Student opportunities' })).toBeVisible();
    // Photo header, credited as its licence requires.
    await expect(page.getByRole('main').getByRole('link', { name: 'Christophe Hendrickx' })).toBeVisible();

    // Search finds a listing whatever its deadline, and is kept in the URL.
    const search = page.getByLabel('Search opportunities or providers');
    await search.fill('NSFAS');
    await expect(page).toHaveURL(/q=NSFAS/);
    await expect(page.getByTestId('opportunity-item')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 3, name: 'NSFAS Bursary' })).toBeVisible();
    await search.fill('');
    await expect(page).not.toHaveURL(/q=/);

    const fields = page.getByRole('region', { name: 'Filter by field of study' });
    await fields.getByRole('button', { name: 'Engineering' }).click();
    await expect(fields.getByRole('button', { name: 'Engineering' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { level: 2, name: /^Engineering/ })).toBeVisible();

    await page.getByRole('tab', { name: /Internships/ }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^Internships/ })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Youth Employment Service (YES) work experience' })).toBeVisible();
  });

  test('the hub pages through listings, keeps the page in the URL and lists closed ones last', async ({ page, request }) => {
    const { bursaries } = await (await request.get(`${API}/bursaries`)).json();
    const pages = Math.ceil(bursaries.length / 10);
    expect(pages).toBeGreaterThan(1);

    await page.goto('/bursaries');
    const items = page.getByTestId('opportunity-item');
    await expect(items).toHaveCount(10);
    // Open and undated listings come before the ones that have closed.
    await expect(items.first()).not.toContainText('Closed');

    const pager = page.getByRole('navigation', { name: 'Opportunities pages' });
    await pager.getByRole('button', { name: 'Next' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(pager.getByText(`Page 2 of ${pages}`, { exact: true })).toBeAttached();
    await expect(pager.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');
    await page.reload();
    await expect(pager.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');

    await pager.getByRole('button', { name: `Page ${pages}`, exact: true }).click();
    await expect(items).toHaveCount(bursaries.length - (pages - 1) * 10);
    await expect(items.last()).toContainText('Closed');

    // Changing the sort or a filter starts again from the first page.
    await page.getByLabel('Sort opportunities').selectOption('title');
    await expect(page).not.toHaveURL(/page=/);
    await expect(pager.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute('aria-current', 'page');
  });

  test('internships page filters by type and search, and keeps them in the URL', async ({ page, request }) => {
    const { total } = await (await request.get(`${API}/opportunities?per_page=1`)).json();
    await page.goto('/opportunities');
    await expect(page.getByRole('heading', { level: 1, name: 'Internships & graduate programmes' })).toBeVisible();
    await expect(page.getByTestId('opportunity-item')).toHaveCount(Math.min(total, 10));

    await page.getByRole('button', { name: 'Graduate programmes' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^Graduate programmes/ })).toBeVisible();
    const search = page.getByLabel('Search opportunities or providers');
    await search.fill('SARS');
    await expect(page).toHaveURL(/q=SARS/);
    await expect(page.getByTestId('opportunity-item')).toHaveCount(2);

    await page.reload();
    await expect(search).toHaveValue('SARS');
    await expect(page.getByTestId('opportunity-item')).toHaveCount(2);
    await expect(page.getByRole('heading', { level: 3, name: 'Chartered Accountant Articles Programme' })).toBeVisible();

    await search.fill('zzzz-no-match');
    await expect(page.getByText('No opportunities match your filters')).toBeVisible();
  });

  test('unknown pages show the 404 page with ways back', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/');
    await page.getByRole('main').getByRole('link', { name: 'Find a res' }).click();
    await expect(page).toHaveURL(/\/properties$/);
  });
});
