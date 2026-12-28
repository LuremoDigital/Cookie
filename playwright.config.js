import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    fullyParallel: true,
    projects: ['chromium', 'firefox', 'webkit'].map((browserName) => ({
        name: browserName,
        use: { browserName },
    })),
});
