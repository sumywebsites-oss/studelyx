import type { Subject } from '../types'

export interface CatalogSubject extends Subject {
  minGrade: number
  maxGrade: number
  optional?: boolean
}

type SubjectRow = [
  id: string,
  nameUk: string,
  nameRu: string,
  icon: string,
  color: string,
  minGrade: number,
  maxGrade: number,
  optional?: boolean,
]

// The catalog follows the subject/integrated-course variants used in the current
// typical programmes of the Ministry of Education and Science of Ukraine. Schools
// can choose between several integrated and separate courses, so optional variants
// are kept in the catalog and can be hidden by the learner.
const rows: SubjectRow[] = [
  ['uk-language', 'Українська мова', 'Украинский язык', 'BookOpenText', '#da6676', 1, 11],
  ['reading', 'Читання', 'Чтение', 'BookOpenText', '#cf7087', 1, 4],
  ['uk-literature', 'Українська література', 'Украинская литература', 'Library', '#e07f65', 5, 11],
  ['foreign-literature', 'Зарубіжна література', 'Зарубежная литература', 'BookMarked', '#9a71d3', 5, 11],
  ['english', 'Англійська мова', 'Английский язык', 'Languages', '#4f93e8', 1, 11],
  ['german', 'Німецька мова', 'Немецкий язык', 'Languages', '#6f83d8', 1, 11, true],
  ['french', 'Французька мова', 'Французский язык', 'Languages', '#7b75d8', 1, 11, true],
  ['polish', 'Польська мова', 'Польский язык', 'Languages', '#d45f75', 1, 11, true],
  ['spanish', 'Іспанська мова', 'Испанский язык', 'Languages', '#df8d4e', 5, 11, true],
  ['minority-language', 'Мова корінного народу або національної меншини', 'Язык коренного народа или национального меньшинства', 'Languages', '#8a78ba', 1, 11, true],

  ['mathematics', 'Математика', 'Математика', 'Calculator', '#7669f3', 1, 6],
  ['algebra', 'Алгебра', 'Алгебра', 'Sigma', '#7669f3', 7, 9],
  ['algebra-analysis', 'Алгебра і початки аналізу', 'Алгебра и начала анализа', 'Sigma', '#6f63e8', 10, 11],
  ['geometry', 'Геометрія', 'Геометрия', 'Triangle', '#bd72df', 7, 11],

  ['yads', 'Я досліджую світ', 'Я исследую мир', 'Earth', '#3fa89b', 1, 4],
  ['natural-science', 'Пізнаємо природу', 'Познаём природу', 'Leaf', '#56aa72', 5, 6],
  ['environment', 'Довкілля', 'Окружающий мир', 'Trees', '#5ca975', 5, 6, true],
  ['natural-integrated', 'Природничі науки', 'Естественные науки', 'Microscope', '#4eaa91', 5, 11, true],
  ['biology', 'Біологія', 'Биология', 'Dna', '#54b884', 7, 9],
  ['biology-ecology', 'Біологія і екологія', 'Биология и экология', 'Dna', '#4cab7b', 10, 11],
  ['geography', 'Географія', 'География', 'Globe2', '#42a99d', 6, 11],
  ['physics', 'Фізика', 'Физика', 'Atom', '#5b88ec', 7, 11],
  ['astronomy', 'Астрономія', 'Астрономия', 'Orbit', '#6576cf', 10, 11, true],
  ['chemistry', 'Хімія', 'Химия', 'FlaskConical', '#3fb5b8', 7, 11],

  ['integrated-history', 'Вступ до історії України та громадянської освіти', 'Введение в историю Украины и гражданское образование', 'Landmark', '#ba805d', 5, 6],
  ['history-ua', 'Історія України', 'История Украины', 'Castle', '#d88757', 7, 11],
  ['world-history', 'Всесвітня історія', 'Всемирная история', 'ScrollText', '#b17a62', 7, 11],
  ['ukraine-world', 'Історія: Україна і світ', 'История: Украина и мир', 'ScrollText', '#b87562', 10, 11, true],
  ['civics', 'Громадянська освіта', 'Гражданское образование', 'Landmark', '#7286a3', 6, 10],
  ['law', 'Основи правознавства', 'Основы правоведения', 'Scale', '#6c829d', 9, 9],
  ['ethics', 'Етика', 'Этика', 'HeartHandshake', '#bd7990', 5, 6, true],
  ['good-neighbor', 'Культура добросусідства', 'Культура добрососедства', 'UsersRound', '#b17b91', 5, 6, true],

  ['informatics', 'Інформатика', 'Информатика', 'Laptop2', '#6284fa', 2, 11],
  ['design-technology', 'Дизайн і технології', 'Дизайн и технологии', 'Hammer', '#8292a0', 1, 4],
  ['technology', 'Технології', 'Технологии', 'Wrench', '#8292a0', 5, 11],
  ['finance', 'Підприємництво і фінансова грамотність', 'Предпринимательство и финансовая грамотность', 'BadgeDollarSign', '#e7a546', 8, 11],
  ['economics', 'Економіка', 'Экономика', 'ChartNoAxesCombined', '#d49a45', 10, 11, true],

  ['health', 'Здоров’я, безпека та добробут', 'Здоровье, безопасность и благополучие', 'HeartPulse', '#63b985', 5, 9],
  ['physical-education', 'Фізична культура', 'Физическая культура', 'Dumbbell', '#4ead86', 1, 11],
  ['art', 'Мистецтво', 'Искусство', 'Palette', '#e878a7', 1, 11],
  ['music', 'Музичне мистецтво', 'Музыкальное искусство', 'Music2', '#d976a5', 1, 9, true],
  ['visual-art', 'Образотворче мистецтво', 'Изобразительное искусство', 'Paintbrush', '#e0808f', 1, 9, true],
  ['defense-ukraine', 'Захист України', 'Защита Украины', 'Shield', '#698674', 10, 11],
]

export const subjects: CatalogSubject[] = rows.map(([id, nameUk, nameRu, icon, color, minGrade, maxGrade, optional]) => ({
  id,
  nameUk,
  nameRu,
  icon,
  color,
  minGrade,
  maxGrade,
  optional,
  booksCount: 0,
  answersCount: 0,
}))

export function subjectAvailableForGrade(subject: Subject, grade: number) {
  if (subject.custom) return true
  const min = subject.minGrade ?? 1
  const max = subject.maxGrade ?? 11
  return grade >= min && grade <= max
}
