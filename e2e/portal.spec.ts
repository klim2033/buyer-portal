import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const rows = (page: Page) => page.locator('[data-item-id]:visible')
const row = (page: Page, id: number) => page.locator(`[data-item-id="${id}"]:visible`)
const demo = (page: Page) => page.getByRole('combobox', { name: /Демо-сценарий/i })
const invoice = (page: Page) => page.getByRole('link', { name: /Скачать счёт/i })
const showPending = (page: Page) => page.getByRole('button', { name: /Показать позицию №\s*10/i })
const payer = (page: Page) => page.locator('summary').filter({ hasText: /Реквизиты/i })
const fullTotal = /131\s*786\s*₽/

test('Основной экран показывает заявку и связывает запросы с предложениями', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/№\s*853933/)
  await expect(demo(page)).toHaveValue('partial')
  await expect(page.locator('[aria-current="step"]:visible')).toHaveCount(1)
  await expect(page.locator('body')).toContainText(/9\s+из\s+10/i, { useInnerText: true })
  await expect(page.locator('body')).toContainText(fullTotal, { useInnerText: true })
  await expect(invoice(page)).toBeInViewport()
  await expect(page.locator('#items-heading')).toBeInViewport()
  await expect(rows(page)).toHaveCount(10)
  await expect(row(page, 1)).toContainText('Труба НПВХ для наружной канализации SN4 Ду110, 3 м')
  await expect(row(page, 1)).toContainText('Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм')
  await expect(row(page, 1)).toContainText(/2\s*038\s*₽/)
  await expect(row(page, 1)).toContainText(/16\s*304\s*₽/)
  await expect(row(page, 1)).toContainText(/2–3/)
  await expect(row(page, 8)).toContainText(/5–7/)
  await expect(row(page, 5)).toContainText(/DEMO-005/)
  await expect(row(page, 5)).toContainText(/5\s*880\s*₽/)

  await payer(page).press('Enter')
  const details = page.locator('details[open]').filter({ has: payer(page) })
  for (const value of ['0000000000', '000000000', 'Учебный адрес, дом 0', 'buyer@example.com']) {
    await expect(details.getByText(value, { exact: true })).toBeVisible()
  }
  await payer(page).press('Enter')
  await expect(details).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Переход к № 10 с клавиатуры не меняет итог и состав счёта', async ({ page }) => {
  await page.goto('/')
  await showPending(page).press('Enter')
  await expect(page.locator('#items-heading')).toBeFocused()
  await expect(page.getByRole('button', { name: /В подборе\s*1/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows(page)).toHaveCount(1)
  await expect(row(page, 10)).toContainText('Тройник DN160/110 45°')
  await expect(row(page, 10)).toContainText(/4\s*шт\./)
  await expect(row(page, 10)).toContainText(/Ожидает подбора/i)
  await expect(row(page, 10)).not.toContainText(/₽|null|undefined|DEMO-/)
  await expect(page.locator('body')).toContainText(fullTotal, { useInnerText: true })
  await expect(invoice(page)).toBeVisible()

  await page.getByRole('button', { name: /Подобраны\s*9/ }).click()
  await expect(rows(page)).toHaveCount(9)
  await expect(row(page, 10)).toHaveCount(0)
  await page.getByRole('button', { name: /Все\s*10/ }).click()
  const ids = await rows(page).evaluateAll(nodes => nodes.map(node => node.getAttribute('data-item-id')))
  expect(ids).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
})

for (const state of ['received', 'matching', 'preparing', 'partial', 'unknown']) {
  test(`Прямая ссылка ?demo=${state}`, async ({ page }) => {
    await page.goto(`/?demo=${state}`)
    const expected = state === 'unknown' ? 'partial' : state
    await expect(demo(page)).toHaveValue(expected)
    await expect(rows(page)).toHaveCount(10)
    const matched = expected === 'received' ? 0 : expected === 'matching' ? 4 : 9
    const stage = expected === 'received' ? 'Заявка получена'
      : expected === 'matching' ? 'Подбор начат' : 'Часть предложения готова'
    const overview = page.getByRole('region', { name: 'Обработка заявки' })
    await expect(overview.getByRole('heading', { name: `Подобрано ${matched} из 10 позиций` })).toBeVisible()
    await expect(overview.getByText(/Сейчас от вас ничего не требуется/)).toBeVisible()
    await expect(overview.locator('[aria-current="step"]')).toContainText(stage)
    await expect(rows(page).filter({ hasText: /DEMO-\d{3}/ })).toHaveCount(matched)
    await expect(row(page, matched + 1)).not.toContainText(/₽|DEMO-|рабочи[хй] д/)
    const body = page.locator('body')
    if (matched === 0) {
      await expect(overview.getByText('Стоимость пока неизвестна')).toBeVisible()
      await expect(body).not.toContainText('₽', { useInnerText: true })
    } else {
      await expect(body).toContainText(matched === 4 ? /54\s*734\s*₽/ : fullTotal, { useInnerText: true })
    }
    if (expected === 'partial') {
      const bill = page.getByLabel('Стоимость и счёт')
      await expect(bill.getByText(/№\s*10.*тройник DN160\/110 45°.*не включена в счёт/i)).toBeVisible()
      await expect(bill).toContainText('стоимость заявки может измениться', { useInnerText: true })
      await expect(invoice(page)).toBeVisible()
      await expect(body).toContainText('DEMO-853933', { useInnerText: true })
      await expect(body).toContainText(/Не оплачено/i, { useInnerText: true })
    } else {
      await expect(invoice(page)).toHaveCount(0)
      await expect(body).not.toContainText(/Не оплачено|DEMO-853933/i, { useInnerText: true })
    }
  })
}

test('Сценарий сохраняется в URL, история и сброс фильтра работают', async ({ page }) => {
  await page.goto('/')
  await showPending(page).click()
  await demo(page).selectOption('preparing')
  await expect(rows(page)).toHaveCount(10)
  await expect(invoice(page)).toHaveCount(0)
  await demo(page).selectOption('matching')
  await expect(page).toHaveURL(/[?&]demo=matching\b/)
  await page.reload()
  await expect(demo(page)).toHaveValue('matching')
  await demo(page).selectOption('received')
  await page.goBack()
  await expect(demo(page)).toHaveValue('matching')
  await page.goForward()
  await expect(demo(page)).toHaveValue('received')
  await demo(page).selectOption('partial')
  await expect(invoice(page)).toBeVisible()
  await expect(row(page, 9)).toContainText('DEMO-009')
})

test('PDF в выдаче и файл после клика совпадают с оригиналом', async ({ page, request }, testInfo) => {
  const original = await readFile('public/materials/invoice-demo.pdf')
  await page.goto('/')
  await showPending(page).click()
  const href = await invoice(page).evaluate(node => (node as HTMLAnchorElement).href)
  expect(new URL(href).origin).toBe(new URL(page.url()).origin)
  const response = await request.get(href)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toMatch(/^application\/pdf\b/i)
  const body = await response.body()
  expect(body.subarray(0, 5).toString()).toBe('%PDF-')
  expect(body.equals(original)).toBe(true)

  const waiting = page.waitForEvent('download')
  await invoice(page).click()
  const download = await waiting
  expect(download.suggestedFilename()).toBe('invoice-demo.pdf')
  const target = testInfo.outputPath('downloaded.pdf')
  await download.saveAs(target)
  expect((await readFile(target)).equals(original)).toBe(true)
})

for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`Отображение при ширине ${width} px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(rows(page)).toHaveCount(10)
    await page.evaluate(async () => { await document.fonts.ready })
    const overflow = () => page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(1)
    await expect(row(page, 6)).toContainText('Муфта ПВХ соединительная для наружной канализации DN110')
    if (process.env.CAPTURE === '1') {
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`portal-${width}.png`) })
    }
    await payer(page).click()
    expect(await overflow()).toBeLessThanOrEqual(1)
    if (process.env.CAPTURE === '1') {
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`payer-${width}.png`) })
    }
    await showPending(page).click()
    await expect(rows(page)).toHaveCount(1)
    await expect(row(page, 10)).toBeVisible()
    expect(await overflow()).toBeLessThanOrEqual(1)
  })
}
