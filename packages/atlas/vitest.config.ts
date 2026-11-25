export default {
  test: {
    environment: 'node',
    // Fixture projects contain their own Playwright specs; only run the engine tests.
    include: ['test/**/*.test.ts'],
  },
};
