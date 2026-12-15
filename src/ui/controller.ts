import { cancelBooking, createBooking, getBookings, getItems } from '../api/client'
import { ItemCard } from '../components/item-card'
import { isQuantityAvailable } from '../domain/availability'
import { parseQuantity, validateEmail } from '../domain/validation'
import { loadDraft, removeDraft, saveDraft } from '../storage/draft'
import { loadFilters, saveFilters } from '../storage/filters'
import { CATEGORIES } from '../models/types'
import type { Booking, BookingStatus, Draft, Item } from '../models/types'

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Произошла неизвестная ошибка.'
}

function statusLabel(status: BookingStatus): string {
  return status === 'active' ? 'Действует' : 'Отменена'
}

function makeElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

export class AppController {
  private readonly root: HTMLElement
  private items: Item[] = []
  private bookings: Booking[] = []
  private itemsLoaded = false
  private selectedItemId: string | null = null
  private search = ''
  private category = 'all'
  private posting = false

  constructor(root: HTMLElement) {
    this.root = root
    this.root.innerHTML = `
      <header class="site-header">
        <a class="brand" href="#top" aria-label="Орбита — на главную"><span class="brand__mark">О</span><span>ОРБИТА<span class="brand__sub">АСТРОНОМИЧЕСКИЙ КЛУБ</span></span></a>
        <a class="header-link" href="#bookings">Мои заявки <span class="header-link__arrow">↗</span></a>
      </header>
      <main id="top">
        <section class="hero" aria-labelledby="hero-title">
          <div class="hero__content"><p class="eyebrow">НАУКА БЛИЖЕ, ЧЕМ КАЖЕТСЯ</p><h1 id="hero-title">Посмотри на<br><em>большее.</em></h1><p class="hero__description">Открываем Вселенную вместе. Выбирай наблюдения, знакомься с ночным небом и бронируй место на встрече клуба.</p><a class="hero__link" href="#catalog">Выбрать событие <span>↓</span></a></div>
          <div class="hero__visual"><img class="hero__resource" src="/images/orbit-mark.svg" alt="Стилизованное изображение планеты с кольцами на фоне звёзд"><div class="orbit orbit--one"></div><div class="orbit orbit--two"></div><div class="planet"><span></span></div><div class="hero__star hero__star--one">✦</div><div class="hero__star hero__star--two">✧</div><div class="hero__caption">51° 30′ N / NIGHT SKY</div></div>
          <div class="hero__index">01 <span>—</span> 03</div>
        </section>
        <section class="intro-strip"><span>СМОТРИ ВВЕРХ</span><p>Каждая встреча — ещё один способ узнать Вселенную.</p><span>EST. 2026</span></section>
        <section class="catalog section" id="catalog" aria-labelledby="catalog-title">
          <div class="section-heading"><div><p class="eyebrow">КАЛЕНДАРЬ КЛУБА</p><h2 id="catalog-title">Ближайшие<br><em>наблюдения</em></h2></div><p class="section-heading__note">Найди событие по душе — от лунных кратеров до далёких галактик.</p></div>
          <div class="filters"><label class="search-field"><span class="visually-hidden">Поиск по названию</span><span aria-hidden="true">⌕</span><input data-testid="catalog-search" id="search-input" type="search" placeholder="Найти событие" autocomplete="off"></label><label class="select-field"><span class="visually-hidden">Категория</span><select data-testid="catalog-category" id="category-select"><option value="all">Все направления</option></select></label><button class="text-button" id="reset-filters" type="button">Сбросить фильтры</button></div>
          <p class="catalog-count" id="catalog-count" aria-live="polite">Загрузка каталога…</p>
          <div class="catalog-grid" id="catalog-grid" data-testid="catalog-grid"></div>
          <div class="empty-state" id="catalog-empty" hidden><span>✧</span><h3>На этой орбите пока пусто</h3><p>Попробуй изменить запрос или сбросить фильтры.</p><button class="button button--secondary" id="empty-reset" type="button">Сбросить фильтры</button></div>
          <div class="notice notice--error" id="catalog-error" role="alert" hidden></div>
          <button class="button button--secondary" id="retry-load" type="button" hidden>Повторить загрузку</button>
        </section>
        <section class="booking-section section" id="booking" aria-labelledby="booking-title">
          <div class="section-heading"><div><p class="eyebrow">ТВОЁ МЕСТО ПОД ЗВЁЗДАМИ</p><h2 id="booking-title">Забронировать<br><em>встречу</em></h2></div><p class="section-heading__note">Выбери мероприятие в каталоге и оставь заявку. Подтверждение появится после сохранения на сервере.</p></div>
          <div class="booking-layout"><aside class="selection-panel" id="selection-panel"><p class="eyebrow">ВЫБРАННОЕ СОБЫТИЕ</p><div id="selected-detail"><p class="selection-placeholder">Пока ничего не выбрано. Выбери событие в каталоге выше.</p></div></aside>
            <form class="booking-form" id="booking-form" data-testid="booking-form" novalidate>
              <div class="form-row"><label for="name-input">Твоё имя</label><input id="name-input" name="name" type="text" minlength="2" maxlength="60" autocomplete="name" required aria-describedby="name-error"><span class="field-error" id="name-error"></span></div>
              <div class="form-row"><label for="email-input">Электронная почта</label><input id="email-input" name="email" type="email" maxlength="120" autocomplete="email" required aria-describedby="email-error"><span class="field-error" id="email-error"></span></div>
              <div class="form-row form-row--short"><label for="quantity-input">Количество мест <span>от 1 до 5</span></label><input id="quantity-input" name="quantity" type="text" inputmode="numeric" value="1" required aria-describedby="quantity-error"><span class="field-error" id="quantity-error"></span></div>
              <div class="form-row"><label for="comment-input">Комментарий <span>необязательно</span><span class="field-counter" id="comment-counter" aria-live="polite">0 / 200</span></label><textarea id="comment-input" name="comment" maxlength="200" rows="3" aria-describedby="comment-error"></textarea><span class="field-error" id="comment-error"></span></div>
              <div class="form-actions"><button class="button button--primary" id="submit-booking" data-testid="submit-booking" type="submit">Забронировать место <span>↗</span></button><button class="text-button" id="save-draft" type="button">Сохранить черновик</button><button class="text-button text-button--muted" id="clear-form" type="button">Очистить форму</button></div>
              <p class="form-message" id="form-message" role="status" aria-live="polite"></p>
            </form>
          </div>
        </section>
        <section class="bookings-section section" id="bookings" aria-labelledby="bookings-title"><div class="section-heading"><div><p class="eyebrow">ТВОЯ ИСТОРИЯ</p><h2 id="bookings-title">Список<br><em>заявок</em></h2></div><p class="section-heading__note">Все заявки клуба сохраняются в общей истории. Отменённые записи остаются здесь.</p></div><div id="bookings-list" class="bookings-list" data-testid="bookings-list"><p class="muted-text">Загрузка заявок…</p></div><div class="notice notice--error" id="bookings-error" role="alert" hidden></div></section>
      </main>
      <footer class="site-footer"><a class="brand brand--footer" href="#top"><span class="brand__mark">О</span><span>ОРБИТА<span class="brand__sub">АСТРОНОМИЧЕСКИЙ КЛУБ</span></span></a><p>СМОТРИ ВВЕРХ. ОСТАЛЬНОЕ — ДЕТАЛИ.</p><span>© 2026 ORBITA CLUB · УЧЕБНЫЙ ПРОЕКТ</span></footer>
    `

    this.populateCategories()
    this.bindEvents()
    this.restoreFilters()
    this.restoreDraft()
    this.updateCommentCounter()
    void this.refreshData(true)
  }

  private populateCategories(): void {
    const select = this.root.querySelector<HTMLSelectElement>('#category-select')
    if (!select) return
    for (const category of CATEGORIES) {
      const option = makeElement('option')
      option.value = category.id
      option.textContent = category.title
      select.append(option)
    }
  }

  private bindEvents(): void {
    const search = this.root.querySelector<HTMLInputElement>('#search-input')
    const category = this.root.querySelector<HTMLSelectElement>('#category-select')
    search?.addEventListener('input', () => {
      this.search = search.value
      this.persistFilters()
      this.renderCatalog()
    })
    category?.addEventListener('change', () => {
      this.category = category.value
      this.persistFilters()
      this.renderCatalog()
    })
    const comment = this.root.querySelector<HTMLTextAreaElement>('#comment-input')
    comment?.addEventListener('input', () => this.updateCommentCounter())
    this.root.querySelector('#reset-filters')?.addEventListener('click', () => this.resetFilters())
    this.root.querySelector('#empty-reset')?.addEventListener('click', () => this.resetFilters())
    this.root
      .querySelector('#retry-load')
      ?.addEventListener('click', () => void this.refreshData(true))
    this.root.querySelector('#catalog-grid')?.addEventListener('defense-select', (event) => {
      if (!(event instanceof CustomEvent) || !isDetail(event.detail)) return
      this.selectedItemId = event.detail.id
      this.renderCatalog()
      this.renderSelected()
    })
    this.root
      .querySelector<HTMLFormElement>('#booking-form')
      ?.addEventListener('submit', (event) => {
        event.preventDefault()
        void this.submitBooking()
      })
    this.root.querySelector('#save-draft')?.addEventListener('click', () => this.persistDraft())
    this.root.querySelector('#clear-form')?.addEventListener('click', () => this.clearForm())
    this.root.querySelector('#bookings-list')?.addEventListener('click', (event) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      const button = target.closest<HTMLButtonElement>('[data-cancel-id]')
      const id = button?.dataset.cancelId
      if (button && id) void this.cancel(id, button)
    })
  }

  private updateCommentCounter(): void {
    const textarea = this.root.querySelector<HTMLTextAreaElement>('#comment-input')
    const counter = this.root.querySelector<HTMLElement>('#comment-counter')
    if (!textarea || !counter) return
    counter.textContent = `${textarea.value.length} / 200`
  }

  private restoreFilters(): void {
    try {
      const filters = loadFilters()
      this.search = filters.search
      this.category = filters.category
      const search = this.root.querySelector<HTMLInputElement>('#search-input')
      const category = this.root.querySelector<HTMLSelectElement>('#category-select')
      if (search) search.value = this.search
      if (category && [...category.options].some((option) => option.value === this.category))
        category.value = this.category
      else this.category = 'all'
    } catch (error) {
      this.setFormMessage(errorText(error), true)
    }
  }

  private restoreDraft(): void {
    try {
      const draft = loadDraft()
      if (!draft) return
      this.applyDraft(draft)
      this.setFormMessage(
        'Черновик восстановлен. Он не резервирует места: остаток проверит сервер.',
        false,
      )
    } catch (error) {
      this.setFormMessage(errorText(error), true)
    }
  }

  private applyDraft(draft: Draft): void {
    this.selectedItemId = draft.itemId || null
    const fields: Record<string, string> = {
      name: draft.name,
      email: draft.email,
      quantity: draft.quantity,
      comment: draft.comment,
    }
    for (const [name, value] of Object.entries(fields)) {
      const field = this.root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[name="${name}"]`,
      )
      if (field) field.value = value
    }
    this.updateCommentCounter()
    this.renderSelected()
  }

  private currentDraft(): Draft {
    const form = this.root.querySelector<HTMLFormElement>('#booking-form')
    const data = form ? new FormData(form) : new FormData()
    return {
      itemId: this.selectedItemId || '',
      name: String(data.get('name') || ''),
      email: String(data.get('email') || ''),
      quantity: String(data.get('quantity') || ''),
      comment: String(data.get('comment') || ''),
    }
  }

  private persistDraft(): void {
    try {
      saveDraft(this.currentDraft())
      this.setFormMessage('Черновик сохранён в этом браузере. Он не резервирует места.', false)
    } catch (error) {
      this.setFormMessage(errorText(error), true)
    }
  }

  private persistFilters(): void {
    try {
      saveFilters({ search: this.search, category: this.category })
    } catch (error) {
      this.setFormMessage(errorText(error), true)
    }
  }

  private resetFilters(): void {
    this.search = ''
    this.category = 'all'
    const search = this.root.querySelector<HTMLInputElement>('#search-input')
    const category = this.root.querySelector<HTMLSelectElement>('#category-select')
    if (search) search.value = ''
    if (category) category.value = 'all'
    this.persistFilters()
    this.renderCatalog()
  }

  private async refreshData(showLoading: boolean): Promise<boolean> {
    const catalogError = this.root.querySelector<HTMLElement>('#catalog-error')
    const bookingsError = this.root.querySelector<HTMLElement>('#bookings-error')
    const retry = this.root.querySelector<HTMLButtonElement>('#retry-load')
    if (showLoading) {
      const count = this.root.querySelector<HTMLElement>('#catalog-count')
      if (count) count.textContent = 'Загружаем каталог…'
      if (catalogError) catalogError.hidden = true
      if (bookingsError) bookingsError.hidden = true
      if (retry) retry.hidden = true
    }

    const [itemsResult, bookingsResult] = await Promise.allSettled([getItems(), getBookings()])
    const itemsFailed = itemsResult.status === 'rejected'
    const bookingsFailed = bookingsResult.status === 'rejected'

    if (itemsResult.status === 'fulfilled') {
      this.items = itemsResult.value
      this.itemsLoaded = true
      this.renderCatalog()
      this.renderSelected()
    } else if (catalogError) {
      catalogError.textContent = `Не удалось загрузить каталог: ${errorText(itemsResult.reason)}. Повторите попытку.`
      catalogError.hidden = false
      const count = this.root.querySelector<HTMLElement>('#catalog-count')
      if (count && this.items.length === 0) count.textContent = 'Каталог пока недоступен.'
    }

    if (bookingsResult.status === 'fulfilled') {
      this.bookings = bookingsResult.value
      this.renderBookings()
    } else {
      if (bookingsError) {
        bookingsError.textContent = errorText(bookingsResult.reason)
        bookingsError.hidden = false
      }
      if (this.bookings.length === 0) {
        const list = this.root.querySelector<HTMLElement>('#bookings-list')
        if (list) list.textContent = 'Не удалось загрузить список заявок. Попробуй обновить данные.'
      }
    }

    if (catalogError && !itemsFailed) catalogError.hidden = true
    if (bookingsError && !bookingsFailed) bookingsError.hidden = true
    if (retry) retry.hidden = !itemsFailed && !bookingsFailed
    return !itemsFailed && !bookingsFailed
  }

  private filteredItems(): Item[] {
    const normalized = this.search.trim().toLocaleLowerCase('ru')
    return this.items.filter((item) => {
      const matchesSearch =
        item.title.toLocaleLowerCase('ru').includes(normalized) ||
        item.description.toLocaleLowerCase('ru').includes(normalized)
      const matchesCategory = this.category === 'all' || item.category === this.category
      return matchesSearch && matchesCategory
    })
  }

  private renderCatalog(): void {
    const grid = this.root.querySelector<HTMLElement>('#catalog-grid')
    const count = this.root.querySelector<HTMLElement>('#catalog-count')
    const empty = this.root.querySelector<HTMLElement>('#catalog-empty')
    if (!grid || !count || !empty) return
    const visibleItems = this.filteredItems()
    count.textContent = `ПОКАЗАНО ${visibleItems.length} ИЗ ${this.items.length} СОБЫТИЙ`
    grid.replaceChildren()
    for (const item of visibleItems) {
      const card = document.createElement('item-card')
      card.setAttribute('data-testid', 'item-card')
      card.dataset.itemId = item.id
      if (card instanceof ItemCard) {
        card.item = item
        card.isSelected = item.id === this.selectedItemId
      }
      grid.append(card)
    }
    empty.hidden = visibleItems.length > 0
    const emptyTitle = empty.querySelector('h3')
    const emptyDescription = empty.querySelector('p')
    const emptyReset = empty.querySelector<HTMLButtonElement>('#empty-reset')
    if (this.items.length === 0) {
      if (emptyTitle) emptyTitle.textContent = 'Каталог пока пуст'
      if (emptyDescription)
        emptyDescription.textContent =
          'Сервер вернул пустой каталог. Попробуй обновить данные позже.'
      if (emptyReset) emptyReset.hidden = true
    } else {
      if (emptyTitle) emptyTitle.textContent = 'На этой орбите пока пусто'
      if (emptyDescription)
        emptyDescription.textContent = 'Попробуй изменить запрос или сбросить фильтры.'
      if (emptyReset) emptyReset.hidden = false
    }
    const resetButton = this.root.querySelector<HTMLButtonElement>('#reset-filters')
    if (resetButton) resetButton.disabled = this.search === '' && this.category === 'all'
  }

  private renderSelected(): void {
    const detail = this.root.querySelector<HTMLElement>('#selected-detail')
    if (!detail) return
    detail.replaceChildren()
    if (!this.selectedItemId) {
      const placeholder = makeElement('p', 'selection-placeholder')
      placeholder.textContent = 'Пока ничего не выбрано. Выбери событие в каталоге выше.'
      detail.append(placeholder)
      return
    }
    if (!this.itemsLoaded) {
      const loading = makeElement('p', 'selection-placeholder')
      loading.textContent = 'Загружаем каталог…'
      detail.append(loading)
      return
    }
    const item = this.items.find((entry) => entry.id === this.selectedItemId)
    if (!item) {
      const missing = makeElement('p', 'selection-placeholder')
      missing.textContent =
        'Ранее выбранное мероприятие больше недоступно. Остальные поля черновика сохранены; отправка невозможна.'
      detail.append(missing)
      return
    }
    const title = makeElement('h3')
    title.textContent = item.title
    const feature = makeElement('p', 'selection-feature')
    feature.textContent = `Объект наблюдения: ${item.feature}`
    const remaining = makeElement('p', 'selection-remaining')
    remaining.textContent = `Свободных мест: ${item.remaining}`
    const remove = makeElement('button', 'text-button text-button--muted')
    remove.type = 'button'
    remove.textContent = 'Снять выбор'
    remove.addEventListener('click', () => {
      this.selectedItemId = null
      this.renderCatalog()
      this.renderSelected()
    })
    detail.append(title, feature, remaining, remove)
  }

  private setFieldError(name: string, message: string): void {
    const error = this.root.querySelector<HTMLElement>(`#${name}-error`)
    const field = this.root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      `[name="${name}"]`,
    )
    if (error) error.textContent = message
    if (field) field.setAttribute('aria-invalid', String(message !== ''))
  }

  private clearFieldErrors(): void {
    for (const name of ['name', 'email', 'quantity', 'comment']) this.setFieldError(name, '')
  }

  private setFormMessage(message: string, isError: boolean): void {
    const element = this.root.querySelector<HTMLElement>('#form-message')
    if (!element) return
    element.textContent = message
    element.classList.toggle('form-message--error', isError)
    element.classList.toggle('form-message--success', !isError && message !== '')
  }

  private async submitBooking(): Promise<void> {
    if (this.posting) return
    this.clearFieldErrors()
    const form = this.root.querySelector<HTMLFormElement>('#booking-form')
    const submit = this.root.querySelector<HTMLButtonElement>('#submit-booking')
    if (!form || !submit) return
    const data = new FormData(form)
    const name = String(data.get('name') || '')
    const email = String(data.get('email') || '')
    const quantityRaw = String(data.get('quantity') || '')
    const comment = String(data.get('comment') || '')
    const quantity = parseQuantity(quantityRaw)
    let valid = true
    if (name.trim().length < 2 || name.trim().length > 60) {
      this.setFieldError('name', 'Имя должно содержать от 2 до 60 символов.')
      valid = false
    }
    if (!validateEmail(email)) {
      this.setFieldError('email', 'Введите email в формате name@example.com.')
      valid = false
    }
    if (quantity === null) {
      this.setFieldError('quantity', 'Укажите целое число от 1 до 5.')
      valid = false
    }
    if (comment.length > 200) {
      this.setFieldError('comment', 'Комментарий должен содержать не более 200 символов.')
      valid = false
    }
    const item = this.items.find((entry) => entry.id === this.selectedItemId)
    if (!item) {
      this.setFormMessage('Сначала выбери доступное мероприятие в каталоге.', true)
      valid = false
    }
    if (!valid || quantity === null || !item) return
    if (!isQuantityAvailable(quantity, item.remaining)) {
      this.setFieldError('quantity', `Сейчас доступно мест: ${item.remaining}. Уменьши количество.`)
      return
    }

    this.posting = true
    submit.disabled = true
    submit.textContent = 'Отправляем заявку…'
    this.setFormMessage('Сохраняем заявку на сервере…', false)
    try {
      const booking = await createBooking({
        itemId: item.id,
        name: name.trim(),
        email: email.trim(),
        quantity,
        comment,
      })
      this.bookings = [booking, ...this.bookings]
      this.items = this.items.map((entry) =>
        entry.id === item.id ? { ...entry, remaining: entry.remaining - quantity } : entry,
      )
      form.reset()
      const quantityInput = this.root.querySelector<HTMLInputElement>('#quantity-input')
      if (quantityInput) quantityInput.value = '1'
      this.updateCommentCounter()
      let cleanupWarning = ''
      try {
        removeDraft()
      } catch (error) {
        cleanupWarning = ` Черновик не удалось удалить: ${errorText(error)}`
      }
      this.renderCatalog()
      this.renderSelected()
      this.renderBookings()
      this.setFormMessage('Заявка сохранена! Сейчас обновим данные с сервера.', false)
      const refreshed = await this.refreshData(false)
      if (refreshed)
        this.setFormMessage(
          `Готово! Место успешно забронировано.${cleanupWarning}`,
          cleanupWarning !== '',
        )
      else
        this.setFormMessage(
          `Заявка сохранена, но данные не удалось обновить. Обнови список вручную; повторно отправлять заявку не нужно.${cleanupWarning}`,
          true,
        )
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'NETWORK_ERROR') {
        const refreshed = await this.refreshData(false)
        this.setFormMessage(
          refreshed
            ? 'Не удалось получить ответ на отправку. Список обновлён: проверь, появилась ли заявка, прежде чем отправлять повторно.'
            : 'Не удалось определить, сохранилась ли заявка. Сервер не ответил; обнови список перед повторной отправкой. Автоматического повтора не было.',
          true,
        )
      } else {
        this.setFormMessage(errorText(error), true)
        if (
          error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === 'CAPACITY_EXCEEDED'
        ) {
          await this.refreshData(false)
        }
      }
    } finally {
      this.posting = false
      submit.disabled = false
      submit.textContent = 'Забронировать место ↗'
    }
  }

  private async cancel(id: string, button: HTMLButtonElement): Promise<void> {
    if (button.disabled) return
    button.disabled = true
    button.textContent = 'Отменяем…'
    try {
      const wasActive = this.bookings.find((booking) => booking.id === id)?.status === 'active'
      const updated = await cancelBooking(id)
      this.bookings = this.bookings.map((booking) => (booking.id === id ? updated : booking))
      const item = this.items.find((entry) => entry.id === updated.itemId)
      if (item && wasActive && updated.status === 'cancelled') {
        this.items = this.items.map((entry) =>
          entry.id === item.id
            ? { ...entry, remaining: entry.remaining + updated.quantity }
            : entry,
        )
      }
      this.renderCatalog()
      this.renderSelected()
      this.renderBookings()
      const refreshed = await this.refreshData(false)
      if (!refreshed) this.setFormMessage('Отмена сохранена, но данные не удалось обновить.', true)
    } catch (error) {
      button.disabled = false
      button.textContent = 'Отменить'
      this.setFormMessage(errorText(error), true)
    }
  }

  private renderBookings(): void {
    const list = this.root.querySelector<HTMLElement>('#bookings-list')
    if (!list) return
    list.replaceChildren()
    if (this.bookings.length === 0) {
      const empty = makeElement('p', 'muted-text')
      empty.textContent = 'Заявок пока нет. Выбери мероприятие и забронируй первое место.'
      list.append(empty)
      return
    }
    for (const booking of this.bookings) {
      const item = this.items.find((entry) => entry.id === booking.itemId)
      const row = makeElement('article', 'booking-row')
      const info = makeElement('div', 'booking-row__info')
      const title = makeElement('h3')
      title.textContent = item?.title || 'Мероприятие удалено из каталога'
      const meta = makeElement('p')
      meta.textContent = `${booking.name} · ${booking.quantity} ${booking.quantity === 1 ? 'место' : booking.quantity < 5 ? 'места' : 'мест'} · ${new Date(booking.createdAt).toLocaleString('ru-RU')}`
      const email = makeElement('p', 'booking-row__email')
      email.textContent = booking.email
      info.append(title, meta, email)
      if (booking.comment !== '') {
        const comment = makeElement('p', 'booking-row__comment')
        comment.textContent = `Комментарий: ${booking.comment}`
        info.append(comment)
      }
      const actions = makeElement('div', 'booking-row__actions')
      const status = makeElement('span', `status status--${booking.status}`)
      status.textContent = statusLabel(booking.status)
      actions.append(status)
      if (booking.status === 'active') {
        const cancel = makeElement('button', 'text-button text-button--danger')
        cancel.type = 'button'
        cancel.dataset.cancelId = booking.id
        cancel.textContent = 'Отменить'
        actions.append(cancel)
      }
      row.append(info, actions)
      list.append(row)
    }
  }

  private clearForm(): void {
    const form = this.root.querySelector<HTMLFormElement>('#booking-form')
    form?.reset()
    this.selectedItemId = null
    this.clearFieldErrors()
    this.updateCommentCounter()
    try {
      removeDraft()
      this.setFormMessage('Форма и черновик очищены. Серверные заявки сохранены.', false)
    } catch (error) {
      this.setFormMessage(errorText(error), true)
    }
    this.renderCatalog()
    this.renderSelected()
  }
}

function isDetail(value: unknown): value is { id: string } {
  return (
    typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string'
  )
}
