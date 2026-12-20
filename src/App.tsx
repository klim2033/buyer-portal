import { useEffect, useState } from 'react'
import { Building2, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { ItemsList, type Filter } from './components/ItemsList'
import { Overview } from './components/Overview'
import { getScenario, parseDemo, type Demo } from './domain/scenarios'
import { order } from './domain/order'
import styles from './App.module.css'

function currentDemo() {
  return parseDemo(new URLSearchParams(location.search).get('demo'))
}

function Payer() {
  const { payer } = order
  return (
    <details className={styles.payer}>
      <summary>
        <span className={styles.organization}>
          <Building2 size={18} aria-hidden />{payer.name}
        </span>
        <span className={styles.disclose}>Реквизиты <ChevronDown size={16} aria-hidden /></span>
      </summary>
      <dl>
        <div><dt>Покупатель и плательщик</dt><dd>{payer.name}</dd></div>
        <div><dt>ИНН</dt><dd>{payer.inn}</dd></div>
        <div><dt>КПП</dt><dd>{payer.kpp}</dd></div>
        <div><dt>Адрес</dt><dd>{payer.address}</dd></div>
        <div><dt>Электронная почта</dt><dd>{payer.email}</dd></div>
      </dl>
    </details>
  )
}

export function App() {
  const [demo, setDemo] = useState(currentDemo)
  const [filter, setFilter] = useState<Filter>('all')
  const scenario = getScenario(demo)

  useEffect(() => {
    function restoreScenario() {
      setDemo(currentDemo())
      setFilter('all')
    }
    window.addEventListener('popstate', restoreScenario)
    return () => window.removeEventListener('popstate', restoreScenario)
  }, [])

  function chooseDemo(value: Demo) {
    const url = new URL(location.href)
    url.searchParams.set('demo', value)
    history.pushState(null, '', url)
    setDemo(value)
    setFilter('all')
  }

  function showPending() {
    setFilter('pending')
    requestAnimationFrame(() => {
      const heading = document.getElementById('items-heading')
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    })
  }

  return (
    <>
      <header className={styles.bar}>
        <div className={styles.container}>
          <div className={styles.identity}>
            <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" width="34" height="34" />
            <span>Кабинет покупателя</span>
          </div>
          <label className={styles.demo}>
            <span>Демо-сценарий</span>
            <span className={styles.control}>
              <SlidersHorizontal size={16} aria-hidden />
              <select aria-label="Демо-сценарий" value={demo}
                onChange={event => chooseDemo(parseDemo(event.target.value))}>
                <option value="received">Заявка получена</option>
                <option value="matching">Идёт подбор</option>
                <option value="preparing">Готовим счёт</option>
                <option value="partial">Счёт доступен</option>
              </select>
              <ChevronDown size={16} aria-hidden />
            </span>
          </label>
        </div>
      </header>
      <main className={styles.container}>
        <div className={styles.title}>
          <h1>Заявка №&nbsp;{order.number}</h1>
          <Payer />
        </div>
        <Overview scenario={scenario} demo={demo} showPending={showPending} />
        <ItemsList items={scenario.items} hasInvoice={scenario.invoiceState === 'ready'}
          filter={filter} onFilter={setFilter} />
        <footer className={styles.footer}>
          <span>Заявка №&nbsp;{order.number}</span>
          <span>Учебные данные · Не для реальных платежей</span>
        </footer>
      </main>
    </>
  )
}
