import { ArrowDown, Check, Download, FileClock, FileText, Info } from 'lucide-react'
import { formatMoney, order, summarize, type Item } from '../domain/order'
import type { Demo, getScenario } from '../domain/scenarios'
import styles from './Overview.module.css'

type Scenario = ReturnType<typeof getScenario>

const stages = ['Заявка получена', 'Подбор начат', 'Часть предложения готова', 'Подбор завершён']

function nameInSentence({ clientName }: Item) {
  return clientName[0].toLocaleLowerCase('ru') + clientName.slice(1)
}

function Progress({ stage }: { stage: Scenario['stage'] }) {
  return (
    <ol className={styles.steps} aria-label="Этапы обработки">
      {stages.map((label, index) => (
        <li key={label} aria-current={index === stage ? 'step' : undefined}
          className={index < stage ? styles.done : index === stage ? styles.active : ''}>
          <span className={styles.dot} aria-hidden>
            {index < stage ? <Check size={16} strokeWidth={3} /> : index + 1}
          </span>
          <span>
            <span className="sr-only">
              {index < stage ? 'Пройдено. ' : index === stage ? 'Сейчас. ' : 'Далее. '}
            </span>
            {label}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Invoice({ scenario, pendingItem }: { scenario: Scenario, pendingItem?: Item }) {
  const { invoice } = order
  const { matched, totalKopecks } = summarize(scenario.items)
  const ready = scenario.invoiceState === 'ready'
  const preparing = scenario.invoiceState === 'preparing'
  const invoiceHref = import.meta.env.BASE_URL + invoice.url.replace(/^\/+/, '')

  return (
    <aside className={styles.invoice} aria-label="Стоимость и счёт">
      <div className={styles.invoiceTitle}>
        <span>
          {ready ? <FileText size={18} aria-hidden /> : <FileClock size={18} aria-hidden />}
          {ready ? 'Счёт № ' + invoice.number : preparing ? 'Счёт готовится' : 'Счёт пока не выставлен'}
        </span>
        {scenario.paymentStatus === 'unpaid' && <span className={styles.unpaid}>Не оплачено</span>}
      </div>
      {totalKopecks !== null ?
        <p className={styles.total}><strong>{formatMoney(totalKopecks)}</strong>
          <span>за {matched} {matched === 4 ? 'позиции' : 'позиций'}</span>
        </p> :
        <p className={styles.unknown}>Стоимость пока неизвестна</p>}
      <p className={styles.explain}>
        {ready && pendingItem
          ? `Позиция №\u00a0${pendingItem.id} — ${nameInSentence(pendingItem)} — пока не включена в счёт. После подбора общая стоимость заявки может измениться.`
          : totalKopecks === null ? 'Покажем стоимость, когда получим первые предложения.'
          : 'Предварительная сумма. Позиции без цены пока не учтены.'}
      </p>
      {ready && <>
        <a className={styles.download} href={invoiceHref} download={invoice.filename}>
          <Download size={19} aria-hidden /> Скачать счёт <span>· PDF</span>
        </a>
        <p className={styles.note}><Info size={14} aria-hidden />Учебный счёт. Оплачивать не нужно.</p>
      </>}
    </aside>
  )
}

type Props = { scenario: Scenario, demo: Demo, showPending: () => void }

export function Overview({ scenario, demo, showPending }: Props) {
  const { pending, matched, total } = summarize(scenario.items)
  const last = pending === 1 ? scenario.items.find(item => item.status === 'pending') : undefined
  const description = {
    received: 'Проверяем состав заявки. Затем начнём подбор.',
    matching: 'Уточняем цены и сроки отгрузки. После проверки первых предложений подготовим счёт.',
    preparing: 'Сверяем цены и готовим счёт на подобранные товары. По одной позиции продолжаем поиск.',
    partial: last ? `Ещё ищем ${nameInSentence(last)}.` : 'Продолжаем подбор.',
  }
  return (
    <section className={styles.overview} aria-label="Обработка заявки">
      <div className={styles.status}>
        <div className={styles.copy} aria-live="polite">
          {demo !== 'partial' && <div className={styles.demoNote}>Демо · предыдущий этап</div>}
          <h2>Подобрано {matched} из {total} позиций</h2>
          <p>{description[demo]} Сейчас от вас ничего не требуется.</p>
          {pending > 0 && matched > 0 && (
            <button type="button" onClick={showPending} className={styles.link}>
              {last ? `Показать позицию № ${last.id}` : `Показать позиции в подборе (${pending})`}
              <ArrowDown size={16} aria-hidden />
            </button>
          )}
        </div>
        <Progress stage={scenario.stage} />
      </div>
      <Invoice scenario={scenario} pendingItem={last} />
    </section>
  )
}
