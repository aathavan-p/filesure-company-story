import { defineConfig } from '@playwright/test'
import local from './playwright.config'

// Use fresh browser contexts and real production data. Never start a local server.
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'story.spec.ts',
  use: {
    ...local.use,
    baseURL: 'https://filesure-company-story-sn56.vercel.app',
  },
})
