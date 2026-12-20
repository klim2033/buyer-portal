import { describe, expect, it } from 'vitest'
import source from '../data/order.json'
import { formatMoney, order, parseOrder, summarize } from './order'
import { getScenario, parseDemo } from './scenarios'

describe('Заявка № 853933', () => {
  it('сохраняет идентификаторы плательщика и учебного документа', () => {
    expect(order.number).toBe('853933')
    expect(order.payer.inn).toBe('0000000000')
    expect(order.payer.kpp).toBe('000000000')
    expect(order.invoice.number).toBe('DEMO-853933')
    expect(order.invoice.url).toBe('/materials/invoice-demo.pdf')
    expect(order.invoice.isTraining).toBe(true)
  })

  it('проверяет все произведения и обе группы сроков отгрузки', () => {
    expect(new Set(order.items.map(item => item.id)).size).toBe(10)
    for (const item of order.items) {
      if (item.status === 'matched') {
        expect(item.quantity * item.unitPriceKopecks).toBe(item.lineTotalKopecks)
      }
    }
    const early = order.items.filter(item => item.shippingEta === '2-3 рабочих дня после оплаты')
    const late = order.items.filter(item => item.shippingEta === '5-7 рабочих дней после оплаты')
    expect(early.map(item => item.id)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(late.map(item => item.id)).toEqual([8, 9])
    expect(summarize(early).totalKopecks).toBe(6_584_400)
    expect(summarize(late).totalKopecks).toBe(6_594_200)
    expect(summarize(order.items)).toEqual({
      matched: 9, pending: 1, total: 10, totalKopecks: 13_178_600,
    })
  })

  it('различает два тройника и исключает из расчёта только № 10', () => {
    expect(order.items.find(item => item.id === 5)).toMatchObject({
      status: 'matched', clientName: 'Тройник DN110 45°', quantity: 6, lineTotalKopecks: 588_000,
    })
    const pending = order.items.filter(item => item.status === 'pending')
    expect(pending).toMatchObject([{
      id: 10, clientName: 'Тройник DN160/110 45°', quantity: 4, lineTotalKopecks: null,
    }])
    expect(summarize(pending).totalKopecks).toBeNull()
  })

  it('не принимает некорректные данные даже при совпадении общей суммы', () => {
    const invalidPrice = structuredClone(source)
    invalidPrice.items.find(row => row.id === 1)!.unitPriceKopecks = 203_801
    expect(() => parseOrder(invalidPrice)).toThrow(/строке 1/)
    const invalidOffer = structuredClone(source)
    invalidOffer.items.find(row => row.id === 10)!.supplierSku = 'DEMO-010'
    expect(() => parseOrder(invalidOffer)).toThrow(/строке 10/)
    const duplicate = structuredClone(source)
    duplicate.items.find(row => row.id === 2)!.id = 1
    expect(() => parseOrder(duplicate)).toThrow(/уникальными/)
    expect(() => parseOrder({ ...source, totalKopecks: 0 })).toThrow(/Итоги/)
  })

  it('сохраняет ненулевые копейки с двумя знаками', () => {
    expect(formatMoney(13_178_600)).toMatch(/^131\s786\s₽$/)
    expect(formatMoney(123_420)).toMatch(/^1\s234,20\s₽$/)
    expect(formatMoney(1)).toMatch(/^0,01\s₽$/)
  })
})

describe('Демонстрационные состояния', () => {
  it.each([
    ['received', 0, 'absent', null, 0, null],
    ['matching', 1, 'absent', null, 4, 5_473_400],
    ['preparing', 2, 'preparing', null, 9, 13_178_600],
    ['partial', 2, 'ready', 'unpaid', 9, 13_178_600],
  ] as const)('%s согласует список, счёт и оплату', (value, stage, invoiceState, paymentStatus, matched, totalKopecks) => {
    expect(parseDemo(value)).toBe(value)
    const state = getScenario(value)
    expect(state).toMatchObject({ stage, invoiceState, paymentStatus })
    expect(summarize(state.items)).toEqual({ total: 10, matched, pending: 10 - matched, totalKopecks })
    for (const item of state.items) {
      if (item.id > matched) {
        expect(item).toMatchObject({
          status: 'pending', supplierName: null, supplierSku: null,
          unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null,
        })
      }
    }
  })

  it('без параметра или с неизвестным значением открывает исходное предложение', () => {
    for (const value of [null, '', 'unknown', 'toString']) expect(parseDemo(value)).toBe('partial')
  })

  it('переходы между режимами не изменяют исходный JSON и предыдущий срез', () => {
    const original = structuredClone(source)
    const initial = getScenario('partial')
    getScenario('preparing')
    getScenario('matching')
    getScenario('received')
    expect(initial.items).toEqual(original.items)
    expect(getScenario('partial')).toEqual(initial)
    expect(order).toEqual(original)
    expect(source).toEqual(original)
  })
})
