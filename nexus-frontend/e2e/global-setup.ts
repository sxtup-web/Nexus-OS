import { execSync } from 'child_process';
import path from 'path';

/**
 * Global setup for Playwright tests.
 * This runs exactly once before all tests.
 * We use it to ensure the test database is migrated and ready.
 */
async function globalSetup() {
  console.log('🔄 Setting up test database...');

  // The DATABASE_URL is already injected by dotenv in playwright.config.ts
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || !dbUrl.includes('5433')) {
    throw new Error('❌ ALARM: DATABASE_URL is not set to the test database. Aborting to protect dev DB.');
  }

  try {
    // Run prisma db push using the backend's schema.
    // We use force-reset to ensure a clean state from the schema definition,
    // though the DB cleaning will be handled by fixtures per test.
    const schemaPath = path.resolve(__dirname, '../../nexus-backend/prisma/schema.prisma');
    
    console.log(`📦 Running Prisma migrations on ${dbUrl}`);
    
    // We use npx prisma db push because we are just ensuring the schema exists.
    execSync(`npx prisma db push --accept-data-loss --schema=${schemaPath}`, {
      env: {
        ...process.env,
        DATABASE_URL: dbUrl,
      },
      stdio: 'inherit',
    });

    console.log('✅ Test database is ready!');
  } catch (error) {
    console.error('❌ Failed to setup test database:', error);
    throw error;
  }
}

export default globalSetup;
