import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.argv[2]);
const label = /FDA\. Lamictal immediate-release prescribing information/i;
const browser = await chromium.launch();
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const load = async (path) => {
      const response = await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded', timeout: 15000 });
      assert.ok(response?.ok(), 'HTTP failure: ' + path);
    };
    const wait = (locator) => locator.waitFor({ state: 'visible' });
    const source = async () => {
      const link = page.locator('a', { hasText: label });
      await link.waitFor({ state: 'attached' });
      assert.match(await link.getAttribute('href'), /^https:\/\/www\.accessdata\.fda\.gov\/drugsatfda_docs\/label\/2025\//);
    };

    for (const [from, to, details] of [
      ['valproate', 'lamotrigine', /after valproate is discontinued/],
      ['lamotrigine', 'valproate', /may require reduction/],
      ['carbamazepine', 'lamotrigine', /epilepsy conversion are separate/],
      ['lamotrigine', 'carbamazepine', /does not provide a conversion ratio/],
      ['lithium', 'lamotrigine', /different label pathways/],
    ]) {
      await load('/tools/switching?from=' + from + '&to=' + to);
      await wait(page.getByRole('heading', { name: /No automatic lamotrigine switch schedule/ }));
      await wait(page.getByText(details));
      assert.equal(await page.getByText('Timeline', { exact: true }).count(), 0);
      assert.doesNotMatch(await page.locator('main').innerText(), /Lamotrigine 150 mg|Stop carbamazepine;|drug-free/);
      await source();
    }
    await load('/tools/switching');
    await page.getByRole('button', { name: /Valproate.*Lamotrigine/i }).click();
    await wait(page.getByRole('heading', { name: /No automatic lamotrigine switch schedule/ }));

    await load('/tools/calculators?tab=lamotrigine');
    await wait(page.getByRole('heading', { name: /Immediate-release lamotrigine: adult bipolar I maintenance/ }));
    await wait(page.getByText(/not for pediatric dosing, epilepsy, extended-release/));
    const schedule = page.getByRole('list', { name: 'FDA Table 5 starting schedule' });
    assert.equal(await schedule.count(), 0);
    const regimen = page.getByRole('radiogroup', { name: 'Co-medication' });
    const choose = async (name, initial, target) => {
      const radio = regimen.getByRole('radio', { name, exact: true });
      await radio.focus();
      await radio.press('Space');
      assert.equal(await radio.getAttribute('aria-checked'), 'true');
      await wait(schedule.getByText(initial, { exact: true }));
      await wait(schedule.getByText(target, { exact: true }));
    };
    await choose('Neither valproate nor a listed inducer', '25 mg once daily', '200 mg/day');
    await choose('Valproate without a listed inducer', '25 mg every OTHER day', '100 mg/day');
    await choose('Listed inducer without valproate', '50 mg/day', 'Up to 400 mg/day (divided)');
    await regimen.getByRole('radio', { name: 'Uncertain / mixed regimen', exact: true }).click();
    assert.equal(await schedule.count(), 0);
    await wait(page.getByText(/more than five lamotrigine half-lives/));
    await wait(page.getByText(/potential benefits clearly outweigh/));
    assert.doesNotMatch(await page.locator('main').innerText(), /~5 days|five-day/i);
    await source();

    await load('/drug/lamotrigine');
    await wait(page.getByRole('heading', { name: 'Lamotrigine', exact: true }));
    await wait(page.getByText(/more than five lamotrigine half-lives/));
    await source();
    await context.close();
    console.log('Lamotrigine switching, calculator and drug card passed at ' + width + ' px.');
  }
} finally {
  await browser.close();
}
