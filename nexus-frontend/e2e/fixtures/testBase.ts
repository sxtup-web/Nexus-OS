import { test as base } from '@playwright/test';
import { clearDatabase, testPrisma } from './db.fixture';
import { LoginPage } from '../pages/LoginPage';
import { DashboardPage } from '../pages/DashboardPage';

// Declare the types of your fixtures.
type MyFixtures = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  db: typeof testPrisma;
};

// Extend base test to include our fixtures and POMs.
export const test = base.extend<MyFixtures>({
  
  // 1. Database Fixture: Provides Prisma client and clears DB state automatically.
  db: async ({}, use) => {
    // Before test: clear database to ensure isolation.
    await clearDatabase();
    
    // Pass the testPrisma instance to the test
    await use(testPrisma);
    
    // After test cleanup can go here if needed.
  },

  // 2. Page Objects Fixtures: Automatically instantiate POMs for tests.
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
});

export { expect } from '@playwright/test';
