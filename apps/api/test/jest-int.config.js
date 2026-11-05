/**
 * Integration tests: real Nest app + real PostgreSQL (docker compose `db`).
 * Run with `npm run test:int` (root) — starts the database first.
 */
module.exports = {
  rootDir: '..',
  testRegex: 'test/int/.*\\.int-spec\\.ts$',
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
  globalSetup: '<rootDir>/test/support/global-setup.ts',
  testTimeout: 30000,
};
