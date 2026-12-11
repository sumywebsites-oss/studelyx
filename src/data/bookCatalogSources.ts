export interface BookCatalogSource {
  id: string
  name: string
  url: string
  host: string
  accent: string
  focusRu: string
  focusUk: string
  descriptionRu: string
  descriptionUk: string
  allowOffline: boolean
}

export const BOOK_CATALOG_SOURCES: BookCatalogSource[] = [
  {
    id: 'pidruchnyk',
    name: 'Pidruchnyk.com.ua',
    url: 'https://pidruchnyk.com.ua/8klas/',
    host: 'pidruchnyk.com.ua',
    accent: '#4f8ee8',
    focusRu: 'Учебники 1–11 классов',
    focusUk: 'Підручники 1–11 класів',
    descriptionRu: 'Большой каталог украинских школьных учебников по классам, предметам и авторам.',
    descriptionUk: 'Великий каталог українських шкільних підручників за класами, предметами й авторами.',
    allowOffline: true,
  },
  {
    id: 'shkola-in-ua',
    name: 'Школа.in.ua',
    url: 'https://shkola.in.ua/pidruchnyky/8-klas/',
    host: 'shkola.in.ua',
    accent: '#21a879',
    focusRu: 'НУШ · 1–11 классы',
    focusUk: 'НУШ · 1–11 класи',
    descriptionRu: 'Каталог учебников НУШ с удобным выбором предмета и конкретного автора.',
    descriptionUk: 'Каталог підручників НУШ зі зручним вибором предмета й конкретного автора.',
    allowOffline: true,
  },
  {
    id: 'linguist',
    name: 'Видавництво Лінгвіст',
    url: 'https://publishing.linguist.ua/oberit-svij-klas/',
    host: 'publishing.linguist.ua',
    accent: '#9367d8',
    focusRu: 'Английский язык',
    focusUk: 'Англійська мова',
    descriptionRu: 'Официальные материалы издательства для изучения английского языка. Доступ регулируется лицензией издателя.',
    descriptionUk: 'Офіційні матеріали видавництва для вивчення англійської мови. Доступ регулюється ліцензією видавця.',
    allowOffline: false,
  },
  {
    id: 'znayshov',
    name: 'Znayshov.com',
    url: 'https://znayshov.com/books',
    host: 'znayshov.com',
    accent: '#ef8b3d',
    focusRu: 'Учебники и учебные материалы',
    focusUk: 'Підручники та навчальні матеріали',
    descriptionRu: 'Дополнительный каталог электронных книг и материалов для разных классов.',
    descriptionUk: 'Додатковий каталог електронних книжок і матеріалів для різних класів.',
    allowOffline: true,
  },
]

export function catalogSourceForUrl(value: string) {
  try {
    const url = new URL(value)
    return BOOK_CATALOG_SOURCES.find((source) => url.hostname === source.host || url.hostname.endsWith(`.${source.host}`))
  } catch {
    return undefined
  }
}
