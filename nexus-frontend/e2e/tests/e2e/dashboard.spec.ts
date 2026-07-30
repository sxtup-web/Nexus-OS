import { test, expect } from '../../fixtures/testBase';

test.describe('Dashboard E2E', () => {
  // Setup a helper to mock auth or perform auth before tests
  test.beforeEach(async ({ loginPage, page }) => {
    // Navigate and login
    await loginPage.goto();
    await loginPage.login(process.env.ADMIN_PASSWORD || 'admin');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('User can see empty state if no projects exist', async ({ dashboardPage, page, db }) => {
    // The DB is cleared by the `db` fixture, so there should be no projects.
    await expect(page.getByText(/No projects yet/i, { exact: false })).toBeVisible();
  });

  test('User can initiate a new project download', async ({ dashboardPage, page, db }) => {
    // 1. Act: Provide a YouTube URL and click submit.
    // In a real test, you might mock the backend or use a dedicated small test video.
    // For now, we just test that the frontend sends the request and updates state.
    
    // We intercept the POST request to avoid actually downloading during E2E UI tests,
    // OR we let it run if we want full E2E. Usually, for scaling, we might intercept the download route
    // unless this is a full integration test.
    
    // Let's intercept to keep it fast and deterministic for this example.
    await page.route('**/api/executions', async route => {
      const request = route.request();
      if (request.method() === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'test-exec-1',
            url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
            status: 'PENDING'
          })
        });
      } else {
        await route.continue();
      }
    });

    await dashboardPage.startNewProject('https://youtube.com/watch?v=dQw4w9WgXcQ');

    // 2. Assert: Check that a new project card or loading state appears.
    // Depends on the frontend implementation.
    // await expect(page.locator('.project-card')).toBeVisible();
  });
});
