/** Plays the guided demo in real browsers on small phones: `npm run e2e [url]`. */
import assert from 'node:assert/strict'
import { type BrowserContext, chromium, type Page } from 'playwright'
import { preview } from 'vite'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

type Texts = typeof en
const server = process.argv[2] ? undefined : await preview({ preview: { port: 4173 } })
const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch()
const problems: string[] = []
const began = Date.now()

/** What one person does on one phone. */
function person(page: Page, t: Texts, who: string) {
  const press = (name: string) => page.getByRole('button', { name }).first().click()
  const step = async (n: number) => {
    await page.getByText(t.guide.step(n, 7)).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${who}: step ${n} is too wide`)
    console.log(`${who}: step ${n} after ${Math.round((Date.now() - began) / 1000)} s`)
  }
  const openSlip = async (code: string) => {
    await page.getByLabel(t.form.label).fill(code)
    await press(t.form.open)
  }
  return {
    page, press, step, openSlip,
    enter: (role: keyof Texts['roles']) => press((t.roles[role] as { name: string }).name),
    next: (role: keyof Texts['roles']) => press(t.demo.play((t.roles[role] as { name: string }).name)),
    announce: () => press(t.health.announce),
    async take(children: number) {
      for (let i = 1; i < children; i++) await press(t.parent.more)
      await press(t.parent.take)
      await page.getByRole('heading', { name: t.parent.current }).waitFor()
      const code = (await page.locator('.slip').first().innerText()).match(/[0-9A-Z]{5}-[0-9A-Z]{5}/)
      assert.ok(code, 'the slip shows its code')
      return code[0]
    },
    vaccinated: () => press(t.health.vaccinated),
    async missing(vaccine: string) {
      await page.getByRole('checkbox', { name: t.health.isMissing(t.vaccines[vaccine]) }).check()
      await press(t.health.openRefund)
    },
    pay: () => press(t.agent.pay),
    async controls(texts = t) {
      const text = await page.locator('main').innerText()
      for (const expected of ['49', texts.funder.keptOf(1, 2), texts.funder.missingAt(texts.clinic), texts.funder.limits]) {
        assert.ok(text.includes(expected), `missing: ${expected}`)
      }
    },
  }
}
async function phone(locale: string): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ locale, viewport: { width: 360, height: 740 } })
  const page = await context.newPage()
  page.on('pageerror', (e) => problems.push(e.message))
  page.setDefaultTimeout(120_000)
  return [context, page]
}

/** One phone plays every role, in English. */
async function alone() {
  const [context, page] = await phone('en-US')
  const p = person(page, en, 'one phone')
  await page.goto(url)
  // Any door opens the demo; it then says whose turn it is.
  await p.enter('parent')
  await p.step(1)
  await p.next('center')
  await p.announce()
  await p.step(2)
  await p.next('parent')
  await p.take(3)
  await p.step(3)
  await p.next('center')
  await p.press(en.form.use(''))
  await p.vaccinated()
  await p.step(4)
  await p.next('parent')
  await p.take(1)
  await p.step(5)
  await p.next('center')
  await p.press(en.form.use(''))
  await p.missing('bcg')
  await p.step(6)
  await p.next('agent')
  await p.press(en.form.use(''))
  await p.pay()
  await p.step(7)
  await p.next('funder')
  await p.controls()
  await p.press(en.money.names.CDF)
  await page.getByText('111,083 FC').waitFor()
  await p.press(en.money.names.USD)
  await page.getByText('$49.00').waitFor()
  await page.reload()
  await p.step(7)
  await p.controls()
  assert.equal(await page.getByRole('link', { name: en.demo.check }).count(), 11)
  // Changing the language keeps the demo and translates what is already recorded.
  await p.press('Français')
  await page.getByText(fr.guide.step(7, 7)).waitFor()
  await p.controls(fr)
  await context.close()
}

/** Two phones: the clerk invites a caregiver, in French. */
async function together() {
  const [one, clerkPage] = await phone('fr-CD')
  const [two, familyPage] = await phone('fr-CD')
  await one.grantPermissions(['clipboard-read', 'clipboard-write'])
  const clerk = person(clerkPage, fr, 'clerk')
  const family = person(familyPage, fr, 'caregiver')
  await clerkPage.goto(url)
  await clerk.enter('center')
  await clerk.step(1)
  await clerk.press(fr.invite.send(fr.roles.parent.name))
  await clerkPage.getByText(fr.invite.copied).waitFor()
  const message = await clerkPage.evaluate(() => navigator.clipboard.readText())
  await familyPage.goto(message.match(/http\S+/)![0])
  await family.step(1)
  assert.ok(!familyPage.url().includes('join'), 'the invitation leaves the address bar')

  await clerk.announce()
  // Nobody touches the caregiver's phone: it learns the news by itself.
  await family.step(2)
  const code = await family.take(2)
  await clerk.step(3)
  await clerkPage.getByText(fr.health.expected(1, 2)).waitFor()
  await clerk.openSlip(code)
  await clerk.missing('bcg')
  await family.step(6)
  await familyPage.getByText(fr.parent.refund).waitFor()
  await familyPage.reload()
  await familyPage.getByText(code).first().waitFor()
  await Promise.all([one.close(), two.close()])
}

await alone()
await together()
assert.deepEqual(problems, [])
console.log('OK: the demo works on one phone and on two, in English and in French, also after a refresh.')
await browser.close()
await server?.close()
process.exit(0)
