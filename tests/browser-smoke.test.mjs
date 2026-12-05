import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

test('SSPACE guest flow and mobile navigation work in a real browser', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 780 }, isMobile: true, deviceScaleFactor: 3 });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    await page.goto(process.env.SSPACE_TEST_URL || 'http://127.0.0.1:4173/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#guestExploreButton').waitFor({ state: 'visible', timeout: 30000 });

    await page.evaluate(async () => { await window.playIntroSplash(); });
    assert.equal(await page.locator('#sspaceIntro').evaluate(el => el.classList.contains('hidden')), true);
    await page.evaluate(async () => { await window.playIntroSplash(); });
    assert.equal(await page.locator('#sspaceIntro').evaluate(el => el.classList.contains('hidden')), true,
      'intro must not replay in the same browser tab');

    await page.locator('#guestExploreButton').click();
    await page.locator('#guestView:not(.hidden)').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#guestView .guest-grid article').count(), 4);
    assert.match(await page.locator('#guestView').innerText(), /aperçu des principales fonctions/i);
    assert.match(await page.locator('#guestView').innerText(), /nécessaire pour publier.*Messenger/i);

    await page.locator('#guestBackToAuth').click();
    await page.locator('#authView:not(.hidden)').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#guestView').evaluate(el => el.classList.contains('hidden')), true);

    await page.locator('#guestExploreButton').click();
    await page.locator('#guestCreateAccount').click();
    assert.match(await page.locator('#authTitle').innerText(), /Rejoins la communauté/i);
    assert.equal(await page.locator('#authSubmit').innerText(), 'Créer mon compte');

    // Exercise the authenticated layout shell without submitting credentials or touching Supabase data.
    await page.evaluate(() => {
      document.querySelector('#authView').classList.add('hidden');
      document.querySelector('#guestView').classList.add('hidden');
      document.querySelector('#appView').classList.remove('hidden');
      document.querySelector('#mobileNav').classList.remove('hidden');
    });
    const navDisplay = await page.locator('#mobileNav').evaluate(el => getComputedStyle(el).display);
    assert.equal(navDisplay, 'flex');
    await page.locator('#mobileNav [data-view="write"]').click();
    await page.waitForTimeout(300);
    const navigationState = await page.evaluate(() => ({
      writeHidden: document.querySelector('#writeView').classList.contains('hidden'),
      activeView: window.activeView || null,
      navButtonActive: document.querySelector('#mobileNav [data-view="write"]').classList.contains('active')
    }));
    assert.equal(navigationState.writeHidden, false,
      'mobile write navigation did not open the composer; state=' + JSON.stringify(navigationState) +
      '; pageErrors=' + JSON.stringify(pageErrors));
    const composer = await page.locator('#quickComposePanel').boundingBox();
    assert.ok(composer && composer.width > 300 && composer.x >= 0 && composer.x + composer.width <= 361,
      'composer must fit the 360px mobile viewport');
    assert.equal(await page.locator('#publishQuick').isVisible(), true);

    await page.goto((process.env.SSPACE_TEST_URL || 'http://127.0.0.1:4173/index.html').replace(/index\.html$/, 'messenger.html'), { waitUntil: 'domcontentloaded' });
    await page.locator('#messengerFrame').waitFor({ state: 'visible' });
    await page.frameLocator('#messengerFrame').locator('#authView').waitFor({ state: 'visible', timeout: 30000 });
    assert.match(await page.locator('.brand').first().innerText(), /SSPACE Messenger/i);
    assert.match(await page.locator('#messengerFrame').getAttribute('src'), /index\.html\?openMessenger=1/);

    assert.deepEqual(pageErrors, [], 'browser runtime must not throw uncaught errors');
  } finally {
    await browser.close();
  }
});
