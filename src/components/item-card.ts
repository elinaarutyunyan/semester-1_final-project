import type { Item } from '../models/types'
import itemCardStyles from './item-card.css?inline'

export class ItemCard extends HTMLElement {
  private currentItem: Item | null = null
  private selected = false
  private listening = false
  private readonly root: ShadowRoot
  private readonly handleSelect = (): void => {
    if (!this.currentItem) return
    const button = this.root.querySelector('button')
    button?.dispatchEvent(
      new CustomEvent('defense-select', {
        bubbles: true,
        composed: true,
        detail: { id: this.currentItem.id },
      }),
    )
  }

  constructor() {
    super()
    this.root = this.attachShadow({ mode: 'open' })
    this.root.innerHTML = `
      <style>${itemCardStyles}</style>
      <article class="item-card">
        <div class="item-card__category"></div>
        <h3 class="item-card__title"></h3>
        <p class="item-card__description"></p>
        <div class="item-card__feature"></div>
        <div class="item-card__meta"><span class="item-card__capacity"></span><span class="item-card__remaining"></span></div>
        <button type="button" class="item-card__button" aria-pressed="false">Выбрать мероприятие</button>
      </article>
    `
  }

  connectedCallback(): void {
    if (this.listening) return
    this.root.querySelector('button')?.addEventListener('click', this.handleSelect)
    this.listening = true
  }

  disconnectedCallback(): void {
    this.root.querySelector('button')?.removeEventListener('click', this.handleSelect)
    this.listening = false
  }

  set item(value: Item) {
    this.currentItem = value
    this.render()
  }

  set isSelected(value: boolean) {
    this.selected = value
    this.render()
  }

  private render(): void {
    if (!this.currentItem) return
    const item = this.currentItem
    const categoryNames: Record<string, string> = {
      moon: 'Луна',
      planets: 'Планеты',
      constellations: 'Созвездия',
    }
    const eyebrow = this.root.querySelector('.item-card__category')
    const title = this.root.querySelector('.item-card__title')
    const description = this.root.querySelector('.item-card__description')
    const feature = this.root.querySelector('.item-card__feature')
    const capacity = this.root.querySelector('.item-card__capacity')
    const remaining = this.root.querySelector('.item-card__remaining')
    const button = this.root.querySelector('button')
    if (eyebrow) eyebrow.textContent = categoryNames[item.category] || 'Мероприятие'
    if (title) title.textContent = item.title
    if (description) description.textContent = item.description
    if (feature) feature.textContent = `Объект: ${item.feature}`
    if (capacity) capacity.textContent = `Всего мест: ${item.capacity}`
    if (remaining) remaining.textContent = `Свободно: ${item.remaining}`
    if (button) {
      button.textContent = this.selected ? 'Выбрано' : 'Выбрать мероприятие'
      button.setAttribute('aria-pressed', String(this.selected))
    }
  }
}

if (!customElements.get('item-card')) customElements.define('item-card', ItemCard)
