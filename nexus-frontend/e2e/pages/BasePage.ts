import { Page, Locator } from '@playwright/test';

/**
 * BasePage encapsulates common Playwright page interactions.
 * Every Page Object Model should extend this class.
 */
export abstract class BasePage {
  readonly page: Page;
  readonly url: string;

  constructor(page: Page, url: string = '') {
    this.page = page;
    this.url = url;
  }

  /**
   * Navigate to the page's URL.
   */
  async goto() {
    await this.page.goto(this.url);
  }

  /**
   * Waits for the page to reach a stable state (e.g. network idle).
   */
  async waitForLoad() {
    await this.page.waitForLoadState('networkidle');
  }
}
