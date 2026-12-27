// Opens the yarn room once an hour and lets the app finish whatever is waiting: label photos to read and barcodes to look up.
// It signs in as its own helper account, which has been invited to the yarn room like anyone else.
// The log of this job is public, so it only ever prints counts.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';

const waiting = () => window.DB.s.yarn.filter(y => window.FINDER.photo(y) || y.find || y.tint).length;
const busy = () => window.DB.s.yarn.some(y => window.FINDER.looking(y) || y.tint);

export async function catchUp(page, {url, email, pass, minutes = 8, step = 3000}) {
  await page.goto(url);
  await page.waitForSelector('#s-form', {state: 'visible', timeout: 30000});
  if (await page.locator('#w-code').isVisible()) await page.click('#s-swap');
  await page.fill('#s-email', email); await page.fill('#s-pass', pass); await page.click('#s-go');
  await page.waitForFunction(() => document.getElementById('app')?.offsetParent !== null || !document.getElementById('s-err').hidden, null, {timeout: 45000});
  if (await page.locator('#s-err').isVisible()) throw Error('Sign-in failed: ' + await page.innerText('#s-err'));
  await page.waitForFunction(() => window.DB?.ready, null, {timeout: 45000}); await page.waitForTimeout(step);
  if (!await page.evaluate(() => window.CLOUD.away?.())) throw Error('The helper isn’t in a shared yarn room yet. Sign in as the helper and join with an invite code.');
  const start = await page.evaluate(waiting); let left = start, quiet = 0;
  if (start) await page.evaluate(() => { window.FINDER.go() });
  for (const end = Date.now() + minutes * 6e4; left && Date.now() < end && quiet < 3;) {
    await page.waitForTimeout(step); left = await page.evaluate(waiting);
    if (await page.evaluate(() => window.FINDER.out())) break;
    quiet = await page.evaluate(busy) ? 0 : quiet + 1;
  }
  await page.waitForTimeout(step);   // gives the last changes time to save
  return {start, left, limit: !!await page.evaluate(() => window.FINDER.out()), off: !!await page.evaluate(() => window.FINDER.off)};
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {HELPER_EMAIL: email, HELPER_PASSWORD: pass, APP_CHECK_TOKEN: token} = process.env, url = 'https://jtischendorf.github.io/yarn-room/';
  if (!email || !pass || !token) { console.log('Not set up yet: add HELPER_EMAIL, HELPER_PASSWORD and APP_CHECK_TOKEN under Settings > Secrets and variables > Actions.'); process.exit(0) }
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    const page = await browser.newPage({timezoneId: 'America/Chicago', serviceWorkers: 'block'});
    // Firebase's own way to let a scheduled job through App Check.
    await page.addInitScript(t => { self.FIREBASE_APPCHECK_DEBUG_TOKEN = t }, token);
    const r = await catchUp(page, {url, email, pass});
    console.log(`${r.start} waiting, ${r.start - r.left} finished, ${r.left} left.${r.limit ? ' Today’s free lookups are used up, so the rest will be tried again next hour.' : ''}`);
    if (r.start && r.off) throw Error('The label reader wouldn’t start. Check APP_CHECK_TOKEN.');
  } catch (e) { console.error(String(e.message).split('\n')[0]); process.exitCode = 1 } finally { await browser.close() }
}
