import { defineConfig } from '@playwright/test'

const deployedURL = process.env.BASE_URL
const previewURL = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: deployedURL || previewURL,
    locale: 'ru-RU',
    viewport: { width: 1366, height: 768 },
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    ...(process.env.WEBKIT === '1'
      ? [{ name: 'webkit', use: { browserName: 'webkit' as const } }]
      : []),
  ],
  webServer: deployedURL
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
        url: previewURL,
        reuseExistingServer: !process.env.CI,
      },
})
