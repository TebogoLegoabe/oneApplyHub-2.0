const { test, expect, API, ADMIN, STUDENT, login } = require('./fixtures');

/** A new, verified student signed in through the API, so each run starts clean. */
const newStudent = async (request, name) => {
  const email = `${name.split(' ')[0].toLowerCase()}.${Date.now()}@e2e.test`;
  const account = { name, email, password: STUDENT.password };
  expect((await request.post(`${API}/auth/register`, { data: { ...account, year_of_study: '3rd Year', faculty: 'Engineering' } })).ok()).toBeTruthy();
  const { code } = await (await request.get(`${API}/__e2e__/verification-code`, { params: { email } })).json();
  expect((await request.post(`${API}/auth/verify-email`, { data: { email, code } })).ok()).toBeTruthy();
  const { access_token: token } = await (await request.post(`${API}/auth/login`, { data: { email, password: account.password } })).json();
  return { ...account, headers: { Authorization: `Bearer ${token}` } };
};

const residence = async (request, search) => {
  const { properties } = await (await request.get(`${API}/properties`, { params: { search, per_page: 1 } })).json();
  return properties[0];
};

const openTab = async (page, name) => {
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
};

test.describe('Admin — moderation', () => {
  test('an admin reads a new review in full and publishes it', async ({ page, request }) => {
    const student = await newStudent(request, 'Ayanda Zulu');
    const home = await residence(request, 'Nota Bene');
    const text = 'The building is quiet during exams and the study room is open late, but the lifts were out for two weeks in March.';
    const created = await request.post(`${API}/reviews/property/${home.id}`, {
      headers: student.headers,
      data: {
        overall_rating: 3, review_text: text, recommend: true, truthful_experience_confirmed: true,
        value_rating: 4, location_rating: 5, safety_rating: 3, cleanliness_rating: 3, management_rating: 2, facilities_rating: 3,
        pros: 'Quiet study room', cons: 'Lifts often broken',
      },
    });
    expect(created.ok()).toBeTruthy();
    const reviewId = (await created.json()).review.id;

    try {
      await login(page, ADMIN);
      await openTab(page, 'Reviews');
      // Reviews waiting for a decision come first, shown in full with every score.
      const review = page.getByTestId('moderation-review').first();
      await expect(review).toContainText(home.name);
      await expect(review).toContainText('Awaiting approval');
      await expect(review).toContainText(text);
      await expect(review).toContainText('Lifts often broken');
      await expect(review.getByRole('list', { name: 'Category scores' })).toContainText('Management 2');

      await page.getByRole('group', { name: 'Review status' }).getByRole('button', { name: /^Awaiting approval/ }).click();
      await expect(page.getByTestId('moderation-review')).toHaveCount(1);
      await review.getByRole('button', { name: 'Approve' }).click();
      await expect(page.getByText(`Review of ${home.name} published.`)).toBeVisible();
      await expect(page.getByText('Nothing waiting for approval')).toBeVisible();

      // Students can now read it on the residence page.
      await page.goto(`/properties/${home.id}`);
      await expect(page.getByRole('region', { name: 'Student reviews' })).toContainText('quiet during exams');
    } finally {
      // Other tests count the seeded reviews, so remove this one again.
      const { access_token: adminToken } = await (await request.post(`${API}/auth/login`, { data: ADMIN })).json();
      await request.delete(`${API}/admin/reviews/${reviewId}`, { headers: { Authorization: `Bearer ${adminToken}` } });
    }
  });

  test('an admin reviews an accommodation application and records a decision', async ({ page, request }) => {
    const student = await newStudent(request, 'Kagiso Molefe');
    const home = await residence(request, 'Braamfontein Gate');
    const submitted = await request.post(`${API}/applications/accommodation`, {
      headers: student.headers,
      data: {
        selectedResidences: [home.id], roomType: 'single', firstName: 'Kagiso', lastName: 'Molefe', idNumber: '0101015009087',
        phoneNumber: '0821234567', studentNumber: '2401234', faculty: 'Engineering', yearOfStudy: '3rd Year', financialAid: 'NSFAS',
        parentGuardianName: 'Lerato Molefe', parentGuardianIdNumber: '7505055009087', parentGuardianPhone: '0831234567',
      },
    });
    expect(submitted.ok(), await submitted.text()).toBeTruthy();

    await login(page, ADMIN);
    await openTab(page, 'Applications');
    const row = page.getByRole('row', { name: /Kagiso Molefe/ });
    await row.getByRole('button', { name: 'Review' }).click();
    const dialog = page.getByRole('dialog', { name: /Kagiso Molefe/ });
    await expect(dialog).toContainText('Student number');
    await dialog.getByLabel('Decision status').selectOption('approved');
    await dialog.getByLabel('Admin notes / feedback to applicant').fill('Welcome to Braamfontein Gate. Check-in details follow by email.');
    await dialog.getByRole('button', { name: 'Save decision' }).click();
    await expect(page.getByText('Application decision saved.')).toBeVisible();

    // The student sees the decision for that residence.
    const mine = await (await request.get(`${API}/applications/accommodation/my`, { headers: student.headers })).json();
    expect(JSON.stringify(mine)).toContain('approved');
  });

  test('an admin marks a residence as NSFAS accredited and students see the badge', async ({ page, request }) => {
    const thutong = await residence(request, 'Thutong');
    expect(thutong.nsfas_accredited).toBe(false);
    try {
      await login(page, ADMIN);
      await openTab(page, 'Properties');
      await page.getByLabel('Search properties').fill('Thutong');
      await expect(page.getByText('1 found', { exact: true })).toBeVisible();
      const toggle = page.getByRole('switch', { name: 'NSFAS accredited: Thutong' });
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
      await toggle.click();
      await expect(page.getByText('Thutong marked as NSFAS accredited.')).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-checked', 'true');

      await page.goto(`/properties/${thutong.id}`);
      await expect(page.getByTestId('nsfas-badge')).toHaveText('NSFAS accredited');
    } finally {
      // Other tests count the seeded NSFAS residences, so put the flag back.
      const { access_token: adminToken } = await (await request.post(`${API}/auth/login`, { data: ADMIN })).json();
      await request.put(`${API}/admin/properties/${thutong.id}`, { headers: { Authorization: `Bearer ${adminToken}` }, data: { nsfas_accredited: false } });
    }
  });

  test('a super admin can reseed opportunities from the data file', async ({ page }) => {
    await login(page, ADMIN);
    await page.getByRole('button', { name: 'Reseed', exact: true }).click();
    await page.getByRole('button', { name: 'Reseed now' }).click();
    await expect(page.getByText('Opportunities reseeded from the default data file.')).toBeVisible();
  });
});
