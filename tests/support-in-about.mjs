import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await mkdir('tests/artifacts', { recursive: true });
try {
  await page.goto('http://127.0.0.1:5187/');
  await page.evaluate(async () => {
    const { createUserProfile } = await import('/src/services/setup.ts');
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const userId = await createUserProfile({ name: 'Тест допомоги', grade: 8, language: 'uk', theme: 'dark', includeSources: false, includeBooks: false });
    useAppStore.getState().setDefaultUserId(userId);
    await useAppStore.getState().selectUser(userId);
  });
  await page.goto('http://127.0.0.1:5187/#/settings');
  const nav = page.locator('.settings-navigation-list');
  await nav.getByRole('button', { name: 'Про застосунок', exact: true }).click();
  const help = page.locator('.about-support:not(.social-policy-draft)');
  await help.waitFor();
  assert.equal(await help.getAttribute('open'), null);
  assert.equal(await page.locator('a[href="#/support"]').count(), 0, 'Help removed from desktop/mobile sidebar links');
  await help.locator(':scope > summary').click();
  await help.locator('.bug-report-form').waitFor();
  await help.locator('input[name="title"]').fill('Перевірка переносу');
  await help.getByPlaceholder('Пошук у частих запитаннях').fill('книжку');
  assert.equal(await help.locator('.faq-list details').count(), 1);
  await help.locator(':scope > summary').click();
  await help.locator(':scope > summary').click();
  assert.equal(await help.locator('input[name="title"]').inputValue(), 'Перевірка переносу', 'Collapsed help preserves unsent draft');
  await help.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tests/artifacts/support-about-desktop.png' });
  await page.goto('http://127.0.0.1:5187/#/support');
  await page.waitForURL('**/#/settings?section=about&support=1');
  await help.locator('.bug-report-form').waitFor();
  assert.equal(await nav.getByRole('button', { name: 'Про застосунок', exact: true }).getAttribute('aria-current'), 'page');
  await nav.getByRole('button', { name: 'Профіль', exact: true }).click();
  await page.evaluate(async () => (await import('/src/store/useAppStore.ts')).useAppStore.getState().setCommandOpen(true));
  await page.locator('.command-input input').fill('допомога');
  await page.locator('.command-results').getByRole('button', { name: /Допомога та FAQ/ }).click();
  await page.locator('.category-about .about-support[open]').waitFor();
  assert.equal(await nav.getByRole('button', { name: 'Про застосунок', exact: true }).getAttribute('aria-current'), 'page', 'Search opens help even when URL is unchanged');
  await page.setViewportSize({ width: 390, height: 844 });
  await help.locator(':scope > summary').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tests/artifacts/support-about-mobile.png' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
  assert.deepEqual(errors, []);
  console.log('PASS: About embeds help, sidebar entry removed, FAQ works, draft survives collapse, legacy URL redirects, search opens the correct section, mobile fits. No reports sent.');
} catch (error) {
  await page.screenshot({ path: 'tests/artifacts/support-about-failure.png' });
  throw error;
} finally {
  await context.close();
  await browser.close();
}
