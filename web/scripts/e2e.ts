/** Plays the guided demo in a real browser on a small phone: `npm run e2e [url]`. */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = process.argv[2] ? undefined : await preview({ preview: { port: 4173 } })
const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 360, height: 740 } })
const problems: string[] = []
page.on('pageerror', (e) => problems.push(e.message))
page.setDefaultTimeout(120_000)

const step = async (n: number) => {
  await page.getByText(`Step ${n} of 7`).waitFor()
  console.log(`Step ${n} reached after ${Math.round((Date.now() - began) / 1000)} s`)
}
const press = (name: string | RegExp) => page.getByRole('button', { name }).first().click()

const began = Date.now()
await page.goto(url)
await press('Try the demo')
await step(1)
await press('Measles is available')
await step(2)
await press('Get a code for Measles')
await step(3)
await press(/^Use /)
await press(/^Vaccinated/)
await step(4)
await press('Get a code for Measles')
await step(5)
await press(/^Use /)
await press(/^No vaccine/)
await step(6)
await press(/^Use /)
await press('Pay transport')
await step(7)

const check = async () => {
  const text = await page.locator('main').innerText()
  for (const expected of ['490 XLM', '1 of 2', 'Measles at Demo health centre', 'Refunded', 'Vaccinated']) {
    assert.ok(text.includes(expected), `missing: ${expected}`)
  }
  assert.equal(await page.getByRole('link', { name: /Check it on Stellar/ }).count(), 10)
}
await check()
await page.reload()
await step(7)
await check()
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
assert.deepEqual(problems, [])
console.log('OK: the guided demo works, also after a refresh.')
await browser.close()
await server?.close()
process.exit(0)
