import type { Book } from '../types'

type BundledBookTemplate = Omit<Book, 'id' | 'userId' | 'currentPage' | 'progress'> & { key: string }

const bundledBookTemplates: BundledBookTemplate[] = [
  { key: 'algebra', subjectId: 'algebra', titleUk: 'Алгебра. 8 клас', titleRu: 'Алгебра. 8 класс', author: 'О. С. Істер', year: 2025, grade: 8, color: '#7669f3', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-algebra-ister-2025.pdf', sourceType: 'bundled', pageCount: 259 },
  { key: 'english', subjectId: 'english', titleUk: 'Англійська мова. 8 клас', titleRu: 'Английский язык. 8 класс', author: 'Старінг', year: 2025, grade: 8, color: '#4f93e8', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-angliyska-stayring-2025.pdf', sourceType: 'bundled', pageCount: 170 },
  { key: 'biology', subjectId: 'biology', titleUk: 'Біологія. 8 клас', titleRu: 'Биология. 8 класс', author: 'П. Г. Балан', year: 2025, grade: 8, color: '#54b884', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-biologia-balan-2025.pdf', sourceType: 'bundled', pageCount: 308 },
  { key: 'finance', subjectId: 'finance', titleUk: 'Підприємництво і фінансова грамотність', titleRu: 'Предпринимательство и финансовая грамотность', author: 'Ролік', year: 2025, grade: 8, color: '#e7a546', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-finans-rolik-2025.pdf', sourceType: 'bundled', pageCount: 133 },
  { key: 'physics', subjectId: 'physics', titleUk: 'Фізика. 8 клас', titleRu: 'Физика. 8 класс', author: 'В. Г. Бар’яхтар', year: 2025, grade: 8, color: '#5b88ec', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-fizyka-bariahtar-2025.pdf', sourceType: 'bundled', pageCount: 294 },
  { key: 'geography', subjectId: 'geography', titleUk: 'Географія. 8 клас', titleRu: 'География. 8 класс', author: 'С. Г. Кобернік', year: 2025, grade: 8, color: '#42a99d', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-geografia-kobernik-2025.pdf', sourceType: 'bundled', pageCount: 272 },
  { key: 'geometry', subjectId: 'geometry', titleUk: 'Геометрія. 8 клас', titleRu: 'Геометрия. 8 класс', author: 'О. С. Істер', year: 2025, grade: 8, color: '#bd72df', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-geometria-ister-2025.pdf', sourceType: 'bundled', pageCount: 219 },
  { key: 'civics', subjectId: 'civics', titleUk: 'Громадянська освіта. 8 клас', titleRu: 'Гражданское образование. 8 класс', author: 'Васильків', year: 2025, grade: 8, color: '#7286a3', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-gr-osvita-vasylkiv-2025.pdf', sourceType: 'bundled', pageCount: 68 },
  { key: 'chemistry', subjectId: 'chemistry', titleUk: 'Хімія. 8 клас', titleRu: 'Химия. 8 класс', author: 'О. В. Григорович', year: 2025, grade: 8, color: '#3fb5b8', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-himia-grygorovych-2025.pdf', sourceType: 'bundled', pageCount: 326 },
  { key: 'informatics', subjectId: 'informatics', titleUk: 'Інформатика. 8 клас', titleRu: 'Информатика. 8 класс', author: 'Н. В. Морзе', year: 2025, grade: 8, color: '#6284fa', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-informatyka-morze-2025.pdf', sourceType: 'bundled', pageCount: 240 },
  { key: 'history-ua', subjectId: 'history-ua', titleUk: 'Історія України. 8 клас', titleRu: 'История Украины. 8 класс', author: 'І. Я. Щупак', year: 2025, grade: 8, color: '#d88757', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-istoria-ukr-schupak-2025.pdf', sourceType: 'bundled', pageCount: 247 },
  { key: 'world-history', subjectId: 'world-history', titleUk: 'Всесвітня історія. 8 клас', titleRu: 'Всемирная история. 8 класс', author: 'І. Я. Щупак', year: 2025, grade: 8, color: '#b17a62', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-istoria-vsesvitnia-schupak-2025.pdf', sourceType: 'bundled', pageCount: 213 },
  { key: 'art', subjectId: 'art', titleUk: 'Мистецтво. 8 клас', titleRu: 'Искусство. 8 класс', author: 'Л. М. Масол', year: 2025, grade: 8, color: '#e878a7', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-mystetstvo-masol-2025.pdf', sourceType: 'bundled', pageCount: 260 },
  { key: 'technology', subjectId: 'technology', titleUk: 'Технології. 8 клас', titleRu: 'Технологии. 8 класс', author: 'І. Ю. Ходзицька', year: 2025, grade: 8, color: '#8292a0', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-tehnologii-hodzytska-2025.pdf', sourceType: 'bundled', pageCount: 258 },
  { key: 'uk-literature', subjectId: 'uk-literature', titleUk: 'Українська література. 8 клас', titleRu: 'Украинская литература. 8 класс', author: 'І. В. Калинич', year: 2025, grade: 8, color: '#e07f65', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-ukrlit-kalynych-2025.pdf', sourceType: 'bundled', pageCount: 307 },
  { key: 'uk-language', subjectId: 'uk-language', titleUk: 'Українська мова. 8 клас', titleRu: 'Украинский язык. 8 класс', author: 'О. В. Заболотний', year: 2025, grade: 8, color: '#da6676', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-ukrmova-zabolotnyi-2025.pdf', sourceType: 'bundled', pageCount: 292 },
  { key: 'foreign-literature', subjectId: 'foreign-literature', titleUk: 'Зарубіжна література. 8 клас', titleRu: 'Зарубежная литература. 8 класс', author: 'Н. Р. Міляновська', year: 2025, grade: 8, color: '#9a71d3', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-zarlit-milianovska-2025.pdf', sourceType: 'bundled', pageCount: 155 },
  { key: 'health', subjectId: 'health', titleUk: 'Здоров’я, безпека та добробут. 8 клас', titleRu: 'Здоровье, безопасность и благополучие. 8 класс', author: 'Т. В. Воронцова', year: 2025, grade: 8, color: '#63b985', descriptionUk: 'Підручник НУШ 2025 року', descriptionRu: 'Учебник НУШ 2025 года', sourceUrl: '/textbooks/8-klas-zdorovia-voroncova-2025.pdf', sourceType: 'bundled', pageCount: 257 },
]

export function catalogEditionForFilename(name: string) {
  const basename = name.replaceAll('\\\\', '/').split('/').pop()?.toLowerCase()
  return bundledBookTemplates.find(book => book.sourceUrl?.split('/').pop() === basename)
}

export const BUNDLED_BOOKS_AVAILABLE = import.meta.env.VITE_BUNDLED_BOOKS_AVAILABLE !== 'false'
export const BUNDLED_BOOK_COUNT = BUNDLED_BOOKS_AVAILABLE ? bundledBookTemplates.length : 0
export const BUNDLED_BOOK_SIZE_MB = 369

export function bundledBooksForUser(userId: string): Book[] {
  if (!BUNDLED_BOOKS_AVAILABLE) return []
  const createdAt = new Date().toISOString()
  return bundledBookTemplates.map(({ key, ...book }) => ({
    ...book,
    id: `bundled-${key}-${userId}`,
    userId,
    coverUrl: book.sourceUrl?.replace('/textbooks/', '/covers/').replace(/\.pdf$/i, '.jpg'),
    currentPage: 1,
    progress: 0,
    createdAt,
  }))
}
