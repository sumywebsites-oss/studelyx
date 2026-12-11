import type { CheatSheet, SheetText } from './cheatSheets.ts'

const t = (uk: string, ru: string, en: string): SheetText => ({ uk, ru, en })

// Draft only: deliberately not registered in cheatSheets until each feature has
// its own acceptance pass. User requested one completed feature at a time.
export const explorerSheets: CheatSheet[] = [
  {
    id: 'number-systems', category: 'informatics', kind: 'numberSystems', preview: '1010₂ = 10₁₀',
    title: t('Системи числення', 'Системы счисления', 'Number systems'),
    description: t('Двійкова, вісімкова, десяткова та шістнадцяткова системи. Перетворення з поясненням.', 'Двоичная, восьмеричная, десятичная и шестнадцатеричная системы. Перевод с объяснением.', 'Binary, octal, decimal and hexadecimal. Convert and see the place-value calculation.'),
    keywords: t('інформатика числа біт байт двійковий код hex bin', 'информатика числа бит байт двоичный код hex bin', 'computer science bit byte binary code hex bin'),
    cardTypes: ['algorithm', 'example', 'table'],
  },
  {
    id: 'currency-notes', category: 'economics', kind: 'currencies', preview: '₴200 · $50 · $100',
    title: t('Валюти та купюри', 'Валюты и купюры', 'Currencies & banknotes'),
    description: t('Як виглядають 200 гривень, 50 і 100 доларів: обидві сторони та історії зображень.', 'Как выглядят 200 гривен, 50 и 100 долларов: обе стороны и сюжеты изображений.', 'Explore both sides of the 200 hryvnia, 50 dollar and 100 dollar notes.'),
    keywords: t('фінансова грамотність гроші банкноти гривня долар Україна США 200 грн 50 100 USD UAH', 'финансовая грамотность деньги банкноты гривна доллар Украина США 200 грн 50 100 USD UAH', 'financial literacy money banknotes hryvnia dollar Ukraine USA 200 UAH 50 USD 100 USD'),
    cardTypes: ['comparison', 'definition'],
    sources: [
      { title: 'НБУ · Банкноти в обігу', url: 'https://bank.gov.ua/ua/uah/obig-banknote#200_2021' },
      { title: 'U.S. Currency Education Program · $50', url: 'https://www.uscurrency.gov/denominations/50' },
      { title: 'U.S. Currency Education Program · $100', url: 'https://www.uscurrency.gov/denominations/100' },
      { title: 'U.S. Currency · Image use', url: 'https://www.uscurrency.gov/media/currency-image-use' },
    ],
  },
]

export interface CurrencyNote {
  id: string
  currency: 'UAH' | 'USD'
  denomination: number
  country: SheetText
  currencyName: SheetText
  design: SheetText
  front: SheetText
  back: SheetText
  images: { front: string; back: string }
  source: string
}

// Public educational images loaded directly from the issuers, not packaged or
// proxied. One side at a time; no print/download mode. See source-use notes in docs.
export const currencyNotes: CurrencyNote[] = [
  { id: 'uah-200-2019', currency: 'UAH', denomination: 200,
    country: t('Україна', 'Украина', 'Ukraine'), currencyName: t('Українська гривня', 'Украинская гривна', 'Ukrainian hryvnia'),
    design: t('Зразок 2019 року · показано випуск 2021 року', 'Образец 2019 года · показан выпуск 2021 года', '2019 design · pictured issue: 2021'),
    front: t('Леся Українка', 'Леся Украинка', 'Lesya Ukrainka'), back: t('В’їзна вежа Луцького замку', 'Въездная башня Луцкого замка', 'Entrance tower of Lutsk Castle'),
    images: { front: 'https://bank.gov.ua/admin_uploads/banknote/97bb906b3e327e90de243321010245db.jpeg', back: 'https://bank.gov.ua/admin_uploads/banknote/7e8dd9ffb8853fd3be65c7ffc90e7022.jpeg' },
    source: 'https://bank.gov.ua/ua/uah/obig-banknote#200_2021' },
  { id: 'usd-50-2004', currency: 'USD', denomination: 50,
    country: t('Сполучені Штати Америки', 'Соединённые Штаты Америки', 'United States of America'), currencyName: t('Долар США', 'Доллар США', 'US dollar'),
    design: t('Дизайн, введений у 2004 році', 'Дизайн, введённый в 2004 году', 'Design introduced in 2004'),
    front: t('Улісс Грант', 'Улисс Грант', 'Ulysses S. Grant'), back: t('Капітолій США', 'Капитолий США', 'United States Capitol'),
    images: { front: 'https://www.uscurrency.gov/sites/default/files/denominations/50-front-2004-present.jpg', back: 'https://www.uscurrency.gov/sites/default/files/denominations/50-back-2004-present.jpg' },
    source: 'https://www.uscurrency.gov/denominations/50' },
  { id: 'usd-100-2013', currency: 'USD', denomination: 100,
    country: t('Сполучені Штати Америки', 'Соединённые Штаты Америки', 'United States of America'), currencyName: t('Долар США', 'Доллар США', 'US dollar'),
    design: t('Дизайн, введений у 2013 році', 'Дизайн, введённый в 2013 году', 'Design introduced in 2013'),
    front: t('Бенджамін Франклін', 'Бенджамин Франклин', 'Benjamin Franklin'), back: t('Індепенденс-хол', 'Индепенденс-холл', 'Independence Hall'),
    images: { front: 'https://www.uscurrency.gov/sites/default/files/denominations/100-front-2013-present.jpg', back: 'https://www.uscurrency.gov/sites/default/files/denominations/100-back-2013-present.jpg' },
    source: 'https://www.uscurrency.gov/denominations/100' },
]
