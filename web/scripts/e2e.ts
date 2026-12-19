/** Plays the guided demo in a real browser on a small phone, in both languages: `npm run e2e [url]`. */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

const server = process.argv[2] ? undefined : await preview({ preview: { port: 4173 } })
const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch()

async function play(locale: string, t: typeof en, other: { name: string; t: typeof en }) {
  const context = await browser.newContext({ locale, viewport: { width: 360, height: 740 } })
  const page = await context.newPage()
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.setDefaultTimeout(120_000)
  const began = Date.now()

  const step = async (n: number) => {
    await page.getByText(t.guide.step(n, 7)).waitFor()
    console.log(`${locale}: step ${n} reached after ${Math.round((Date.now() - began) / 1000)} s`)
  }
  const press = (name: string) => page.getByRole('button', { name }).first().click()
  const check = async (texts: typeof en) => {
    const text = await page.locator('main').innerText()
    const { Paid, Vaccinated } = texts.slip.stamps
    for (const expected of ['490 XLM', texts.funder.keptOf(1, 2), texts.funder.missingAt(texts.clinic), Paid!, Vaccinated!]) {
      assert.ok(text.includes(expected), `missing: ${expected}`)
    }
    assert.equal(await page.getByRole('link', { name: texts.demo.check }).count(), 10)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
  }

  // The page opens in the phone's language.
  await page.goto(url)
  await press(t.home.start)
  await step(1)
  await press(t.health.isAvailable(t.vaccines.bcg))
  await step(2)
  await press(t.parent.takeFor(t.vaccines.bcg))
  await step(3)
  await press(t.form.use(''))
  await page.getByRole('button', { name: t.health.vaccinated, exact: true }).click()
  await step(4)
  await press(t.parent.takeFor(t.vaccines.bcg))
  await step(5)
  await press(t.form.use(''))
  await page.getByRole('button', { name: t.health.noVaccine, exact: true }).click()
  await step(6)
  await press(t.form.use(''))
  await press(t.agent.pay)
  await step(7)
  await check(t)
  await page.reload()
  await step(7)
  await check(t)
  // Changing the language keeps the demo and translates what is already recorded.
  await press(other.name)
  await page.getByText(other.t.guide.step(7, 7)).waitFor()
  await check(other.t)
  assert.deepEqual(problems, [])
  await context.close()
}

await play('en-US', en, { name: 'Français', t: fr })
await play('fr-CD', fr, { name: 'English', t: en })
console.log('OK: the guided demo works in English and in French, also after a refresh.')
await browser.close()
await server?.close()
process.exit(0)
