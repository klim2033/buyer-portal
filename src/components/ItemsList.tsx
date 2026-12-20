import { useSyncExternalStore } from 'react'
import { formatMoney, summarize, type Item } from '../domain/order'
import styles from './ItemsList.module.css'

export type Filter = 'all' | 'matched' | 'pending'

type ListProps = {
  items: readonly Item[]
  hasInvoice: boolean
}

type ItemsListProps = ListProps & {
  filter: Filter
  onFilter: (filter: Filter) => void
}

// Keep a single accessible representation of each position at any viewport width.
const compact = window.matchMedia('(max-width: 959px)')

function subscribeToLayout(update: () => void) {
  compact.addEventListener('change', update)
  return () => compact.removeEventListener('change', update)
}

function ProductNames({ item }: { item: Item }) {
  return (
    <dl className={styles.names}>
      <dt>Вы запросили</dt>
      <dd>{item.clientName}</dd>
      {item.status === 'matched' && (
        <>
          <dt>Предлагаем</dt>
          <dd>
            <strong>{item.supplierName}</strong>
            <span className={styles.sku}>
              <span className={styles.srOnly}>Артикул </span>{item.supplierSku}
            </span>
          </dd>
        </>
      )}
    </dl>
  )
}

function PendingNotice({ hasInvoice }: { hasInvoice: boolean }) {
  return (
    <div className={styles.pending}>
      <strong>Ожидает подбора</strong>
      <p>Цена и срок пока неизвестны.{hasInvoice && ' В счёт не включено.'}</p>
    </div>
  )
}

function shippingTime(eta: string) {
  return eta.replace(/(\d)-(?=\d)/, '$1–').replace(/ после оплаты$/, '')
}

function ItemsTable({ items, hasInvoice }: ListProps) {
  return (
    <table className={styles.table} aria-labelledby="items-heading">
      <thead>
        <tr>
          <th scope="col" className={styles.number}>№</th>
          <th scope="col">Товар</th>
          <th scope="col" className={styles.amount}>Количество</th>
          <th scope="col" className={styles.amount}>Цена за ед.</th>
          <th scope="col" className={styles.amount}>Сумма</th>
          <th scope="col" className={styles.shipping}>Отгрузка после оплаты</th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.id} data-item-id={item.id}>
            <th scope="row" className={styles.number}>{item.id}</th>
            <td><ProductNames item={item} /></td>
            <td className={styles.amount}>{item.quantity} {item.unit}</td>
            {item.status === 'matched' ? (
              <>
                <td className={styles.amount}>{formatMoney(item.unitPriceKopecks)}</td>
                <td className={styles.amount}><strong>{formatMoney(item.lineTotalKopecks)}</strong></td>
                <td className={styles.shipping}>{shippingTime(item.shippingEta)}</td>
              </>
            ) : (
              <td colSpan={3} className={styles.noticeCell}>
                <PendingNotice hasInvoice={hasInvoice} />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ItemCards({ items, hasInvoice }: ListProps) {
  return (
    <ol className={styles.cards} role="list" aria-labelledby="items-heading">
      {items.map(item => (
        <li key={item.id} data-item-id={item.id} value={item.id}>
          <div className={styles.cardHeading}>
            <span>Позиция № {item.id}</span>
            {item.status === 'pending' && <strong>{item.quantity} {item.unit}</strong>}
          </div>
          <ProductNames item={item} />
          {item.status === 'matched' ? (
            <>
              <p className={styles.equation}>
                <span><span className={styles.srOnly}>Количество </span>{item.quantity} {item.unit}</span>
                <span aria-hidden="true">×</span>
                <span><span className={styles.srOnly}>Цена за единицу </span>{formatMoney(item.unitPriceKopecks)}</span>
                <span aria-hidden="true">=</span>
                <strong><span className={styles.srOnly}>Сумма </span>{formatMoney(item.lineTotalKopecks)}</strong>
              </p>
              <p className={styles.eta}>Отгрузка через {shippingTime(item.shippingEta)} после оплаты</p>
            </>
          ) : <PendingNotice hasInvoice={hasInvoice} />}
        </li>
      ))}
    </ol>
  )
}

export function ItemsList({ items, hasInvoice, filter, onFilter }: ItemsListProps) {
  const isCompact = useSyncExternalStore(subscribeToLayout, () => compact.matches)
  const { total, matched, pending } = summarize(items)
  const filters = [
    { key: 'all', label: 'Все', count: total },
    { key: 'matched', label: 'Подобраны', count: matched },
    { key: 'pending', label: 'В подборе', count: pending },
  ] as const
  const results = items.filter(item => filter === 'all' || item.status === filter)
  const List = isCompact ? ItemCards : ItemsTable

  return (
    <section className={styles.panel} aria-labelledby="items-heading">
      <div className={styles.toolbar}>
        <h2 id="items-heading" tabIndex={-1}>Состав заявки</h2>
        {matched > 0 && pending > 0 && (
          <div className={styles.filters} role="group" aria-label="Фильтр позиций">
            {filters.map(({ key, label, count }) => (
              <button type="button" key={key} aria-pressed={filter === key} onClick={() => onFilter(key)}>
                {label} <span>{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        Показано позиций — {results.length} из {total}
      </p>
      <List items={results} hasInvoice={hasInvoice} />
    </section>
  )
}
