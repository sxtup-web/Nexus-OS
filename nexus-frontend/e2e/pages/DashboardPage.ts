import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class DashboardPage extends BasePage {
  readonly createProjectButton: Locator;
  readonly projectList: Locator;
  readonly urlInput: Locator;

  constructor(page: Page) {
    super(page, '/dashboard');
    this.createProjectButton = page.getByRole('button', { name: /New Project/i });
    this.projectList = page.locator('.project-list'); // Adjust selector
    this.urlInput = page.getByPlaceholder(/YouTube URL/i); // Adjust selector
  }

  async startNewProject(url: string) {
    await this.urlInput.fill(url);
    await this.createProjectButton.click();
  }
}
