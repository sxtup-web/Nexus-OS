import { PrismaClient } from '../../nexus-backend/node_modules/@prisma/client/index.js';

/**
 * Creates a Prisma Client specifically for tests.
 * Assumes DATABASE_URL is already injected by dotenv.
 */
export const testPrisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

/**
 * Helper to truncate all tables in the database.
 * We use CASCADE to handle foreign key constraints automatically.
 */
export async function clearDatabase() {
  const tableNames = await testPrisma.$queryRaw<
    Array<{ tablename: string }>
  >`SELECT tablename FROM pg_tables WHERE schemaname='public'`;

  const tables = tableNames
    .map(({ tablename }) => tablename)
    .filter((name) => name !== '_prisma_migrations')
    .map((name) => `"public"."${name}"`)
    .join(', ');

  if (tables.length > 0) {
    try {
      await testPrisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} CASCADE;`);
    } catch (error) {
      console.error('Error truncating tables:', error);
      throw error;
    }
  }
}
