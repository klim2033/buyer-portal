import source from '../data/order.json'

type RequestLine = {
  id: number
  clientName: string
  quantity: number
  unit: string
}

type Offer = {
  status: 'matched'
  supplierName: string
  supplierSku: string
  unitPriceKopecks: number
  lineTotalKopecks: number
  shippingEta: string
}

type Pending = {
  status: 'pending'
  supplierName: null
  supplierSku: null
  unitPriceKopecks: null
  lineTotalKopecks: null
  shippingEta: null
}

export type Item = RequestLine & (Offer | Pending)

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

const isNatural = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0

function isValidItem(row: (typeof source.items)[number]): row is Item {
  if (!isNatural(row.id) || !isNatural(row.quantity) || !isText(row.clientName) || !isText(row.unit)) {
    return false
  }

  if (row.status === 'pending') {
    return row.supplierName === null && row.supplierSku === null && row.shippingEta === null
      && row.unitPriceKopecks === null && row.lineTotalKopecks === null
  }

  return row.status === 'matched'
    && isText(row.supplierName) && isText(row.supplierSku) && isText(row.shippingEta)
    && isNatural(row.unitPriceKopecks) && isNatural(row.lineTotalKopecks)
    && row.quantity * row.unitPriceKopecks === row.lineTotalKopecks
}

export function summarize(items: readonly Item[]) {
  let matched = 0
  let totalKopecks: number | null = null
  for (const item of items) {
    if (item.status === 'matched') {
      matched += 1
      totalKopecks = (totalKopecks ?? 0) + item.lineTotalKopecks
    }
  }
  return { matched, pending: items.length - matched, total: items.length, totalKopecks }
}

export function parseOrder(raw: typeof source) {
  const { payer, invoice, paymentStatus } = raw
  if (!isText(raw.number) || raw.currency !== 'RUB' || paymentStatus !== 'unpaid') {
    throw new Error('Проверьте номер заявки, валюту и статус оплаты')
  }
  if (!isText(payer.name) || !isText(payer.email) || !isText(payer.address)
    || !isText(payer.inn) || !/^\d{10}$/.test(payer.inn)
    || !isText(payer.kpp) || !/^\d{9}$/.test(payer.kpp)) {
    throw new Error('Некорректные реквизиты плательщика')
  }
  if (!invoice.isTraining || !isText(invoice.number) || !/^[\w-]+\.pdf$/.test(invoice.filename)
    || invoice.url !== `/materials/${invoice.filename}`) {
    throw new Error('Проверьте данные учебного счёта')
  }

  const items = raw.items.map((row, index): Item => {
    if (!isValidItem(row)) throw new Error(`Некорректная позиция в строке ${index + 1}`)
    return row
  })
  const summary = summarize(items)
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Номера позиций должны быть уникальными')
  }
  if (summary.matched !== raw.processedCount || summary.total !== raw.totalCount
    || summary.totalKopecks !== raw.totalKopecks || !Number.isSafeInteger(raw.totalKopecks)) {
    throw new Error('Итоги заявки не совпадают с составом позиций')
  }
  return { ...raw, paymentStatus, items } as const
}

export const order = parseOrder(source)

const currency = { style: 'currency', currency: order.currency } as const
const wholeRubles = new Intl.NumberFormat('ru-RU', { ...currency, maximumFractionDigits: 0 })
const withKopecks = new Intl.NumberFormat('ru-RU', currency)

export function formatMoney(kopecks: number): string {
  const formatter = kopecks % 100 === 0 ? wholeRubles : withKopecks
  return formatter.format(kopecks / 100)
}
