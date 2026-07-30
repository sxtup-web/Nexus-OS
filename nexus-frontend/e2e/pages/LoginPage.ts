import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class LoginPage extends BasePage {
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    super(page, '/');
    // Using placeholder or robust semantic selectors where possible.
    this.passwordInput = page.getByPlaceholder('Enter master password');
    this.submitButton = page.getByRole('button', { name: /Access Studio/i });
    
    // In our UI, the ErrorBoundary or toast messages might show errors.
    // Adjust selector based on actual application markup.
    this.errorMessage = page.locator('.text-red-500'); 
  }

  async login(password: string) {
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
}
