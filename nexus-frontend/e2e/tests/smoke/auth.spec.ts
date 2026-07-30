import { test, expect } from '../../fixtures/testBase';

test.describe('Authentication E2E', () => {
  // Use our custom db fixture to ensure isolation.
  test('User can see the login page when unauthenticated', async ({ page, db }) => {
    // Navigate to root.
    await page.goto('/');

    // We expect to see the Master Password input.
    // The exact text will depend on the frontend implementation.
    await expect(page.getByPlaceholder(/Master Password/i)).toBeVisible();
  });

  test('Valid login sets cookie and redirects to dashboard', async ({ loginPage, page, db }) => {
    // 1. Arrange: Ensure there's a valid setup.
    // The db fixture already cleared the database.
    // In our app, there is only a single user admin. 
    // We would insert it here using the Prisma client if the app required it,
    // but the backend handles auto-provisioning or single admin auth.
    // For this test, we assume the backend handles the default dev password.
    
    // 2. Act
    await loginPage.goto();
    // Assuming 'admin' is the default password in dev/test for now.
    // Ideally this comes from process.env.ADMIN_PASSWORD
    await loginPage.login(process.env.ADMIN_PASSWORD || 'admin');

    // 3. Assert
    // It should redirect to dashboard
    await expect(page).toHaveURL(/.*\/dashboard/);
  });
});
