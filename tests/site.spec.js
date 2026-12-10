import { expect, test } from '@playwright/test';

for (const width of [320, 390, 768, 1440]) {
  test(`loads all page assets without horizontal overflow at ${width}px`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('requestfailed', request => errors.push(request.url()));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto('./');
    expect(response.status()).toBe(200);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('A cleaner space.A better feeling.');
    const metrics = await page.evaluate(async () => {
      await document.fonts.ready;
      const images = [...document.images];
      await Promise.all(images.map(image => {
        image.loading = 'eager';
        return image.decode();
      }));
      return {
        visible: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
        fonts: [...document.fonts].map(font => font.status)
      };
    });
    expect(metrics.content).toBe(metrics.visible);
    expect(metrics.fonts).toEqual(['loaded', 'loaded']);
    expect(errors).toEqual([]);
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: width <= 850 });
  });
}

test('mobile menu supports keyboard opening, Escape and an unobstructed anchor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const menu = page.getByRole('button', { name: 'Menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  const services = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Cleaning services' });
  await expect(services).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(services).toBeHidden();
  await menu.click();
  await services.click();
  await expect(page).toHaveURL(/#services$/);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#services')).toBeFocused();
  expect(await page.locator('#services').evaluate(section => section.getBoundingClientRect().top)).toBeGreaterThan(64);
});

test('creates, copies and edits a handover draft without sending a request', async ({ page, context }) => {
  const external = [];
  await page.route(/.*/, route => {
    if (!route.request().url().startsWith('http://127.0.0.1:')) {
      external.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');
  const service = page.locator('#request-form').getByLabel('Cleaning type');
  await page.getByRole('link', { name: 'Get a handover quote' }).click();
  await expect(service).toHaveValue('End of tenancy / handover cleaning');
  await page.getByRole('button', { name: 'Preview my request' }).click();
  await expect(page.getByLabel('London postcode')).toBeFocused();
  await page.getByLabel('London postcode').fill('London');
  await page.getByLabel('Property type').selectOption('Flat');
  await page.getByLabel('Bedrooms').fill('2');
  await page.getByLabel('Bathrooms').fill('1');
  await page.getByRole('button', { name: 'Preview my request' }).click();
  expect(await page.getByLabel('London postcode').evaluate(input => input.validationMessage)).toContain('SW11');
  await page.getByLabel('London postcode').fill('sw11 2aa');
  await page.getByLabel('Anything we should know?').fill('Please include the oven.');
  await page.getByRole('button', { name: 'Preview my request' }).click();
  await expect(page.getByRole('heading', { name: 'Your quote draft' })).toBeFocused();
  await expect(page.getByLabel('Request text')).toHaveValue(/Postcode: SW11 2AA[\s\S]+Please include the oven\./);
  await page.getByRole('button', { name: 'Copy request' }).click();
  await expect(page.getByRole('status')).toHaveText('Copied. Nothing has been sent.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Bathrooms: 1');
  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(service).toBeFocused();
  await expect(page.getByLabel('Bedrooms')).toHaveValue('2');
  expect(external).toEqual([]);
});

test('supports service shortcuts, FAQ and the independent price guide link', async ({ page }) => {
  await page.goto('./');
  const service = page.locator('#request-form').getByLabel('Cleaning type');
  await page.getByRole('link', { name: 'Enquire about a deep clean' }).click();
  await expect(service).toHaveValue('Deep cleaning');
  await page.getByRole('link', { name: 'Enquire about domestic cleaning' }).click();
  await expect(service).toHaveValue('Domestic cleaning');
  const faq = page.getByText('Can I get an estimate online?', { exact: true });
  await faq.click();
  await expect(page.getByRole('link', { name: 'official calculator', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the official calculator' })).toHaveAttribute('href', 'https://crystalshine.uk/instant-estimate');
});

test('animates the glass once, can replay, and responds to reduced motion', async ({ page }) => {
  await page.goto('./');
  const replay = page.getByRole('button', { name: 'Replay the shine' });
  const glass = page.locator('.hero-window');
  await expect(replay).toBeVisible();
  await replay.click();
  await expect(glass).toHaveClass(/is-shining/);
  await expect(glass).not.toHaveClass(/is-shining/, { timeout: 5000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(replay).toBeHidden();
  await expect(page.locator('.hero-photo')).toBeVisible();
  await expect(glass).not.toHaveClass(/is-shining/);
});

test('shows the static interior when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return type === 'webgl' ? null : context.call(this, type, options);
    };
  });
  await page.goto('./');
  await page.locator('.hero-photo').evaluate(image => image.decode());
  await expect(page.locator('.hero-photo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replay the shine' })).toBeHidden();
});
