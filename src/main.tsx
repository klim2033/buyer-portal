import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { order } from './domain/order'
import './styles/base.css'

document.title = 'Заявка № ' + order.number + ' · Кабинет покупателя'

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)
