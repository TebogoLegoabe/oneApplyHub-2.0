const { test, expect } = require('./fixtures');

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

  test('bursary hub filters by field and switches to internships', async ({ page }) => {
    await page.goto('/bursaries');
    await expect(page.getByRole('heading', { level: 1, name: 'Student opportunities' })).toBeVisible();
    // Photo header, credited as its licence requires.
    await expect(page.getByRole('main').getByRole('link', { name: 'Christophe Hendrickx' })).toBeVisible();
    await expect(page.getByText('NSFAS Bursary', { exact: true })).toBeVisible();

    const fields = page.getByRole('region', { name: 'Filter by field of study' });
    await fields.getByRole('button', { name: 'Engineering' }).click();
    await expect(fields.getByRole('button', { name: 'Engineering' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { level: 2, name: /^Engineering/ })).toBeVisible();

    await page.getByRole('tab', { name: /Internships/ }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^Internships/ })).toBeVisible();
    await expect(page.getByText('Software Engineering Internship')).toBeVisible();
  });

  test('internships page filters by type and search', async ({ page }) => {
    await page.goto('/opportunities');
    await expect(page.getByRole('heading', { level: 1, name: 'Internships & graduate programmes' })).toBeVisible();
    await page.getByRole('button', { name: 'Graduate programmes' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^Graduate programmes/ })).toBeVisible();
    await page.getByLabel('Search opportunities or providers').fill('zzzz-no-match');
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
