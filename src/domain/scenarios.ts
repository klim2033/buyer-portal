import { order, type Item } from './order'

export type Demo = 'partial' | 'preparing' | 'matching' | 'received'

export function parseDemo(value: string | null): Demo {
  return value === 'received' || value === 'matching' || value === 'preparing' ? value : 'partial'
}

type Scenario = {
  items: Item[]
  stage: 0 | 1 | 2
  invoiceState: 'absent' | 'preparing' | 'ready'
  paymentStatus: 'unpaid' | null
}

function withoutOffer({ id, clientName, quantity, unit }: Item): Item {
  return {
    id, clientName, quantity, unit,
    status: 'pending',
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
  }
}

export function getScenario(demo: Demo): Scenario {
  const items = order.items.map(item => {
    if (demo === 'received' || (demo === 'matching' && item.id > 4)) return withoutOffer(item)
    return { ...item }
  })
  return {
    items,
    stage: demo === 'received' ? 0 : demo === 'matching' ? 1 : 2,
    invoiceState: demo === 'partial' ? 'ready' : demo === 'preparing' ? 'preparing' : 'absent',
    paymentStatus: demo === 'partial' ? order.paymentStatus : null,
  }
}
