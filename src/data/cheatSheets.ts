import type { Language } from '../types'
import { extendedCheatSheets } from './cheatSheetsExtended.ts'

export type SheetText = { uk: string; ru: string; en: string; de?: string; es?: string }
export const sheetText = (language: Language, value: SheetText) => value[language] ?? value.en
const l = (uk: string, ru: string, en: string): SheetText => ({ uk, ru, en })
export type SheetCategory = 'math' | 'geometry' | 'physics' | 'chemistry' | 'biology' | 'ukrainian' | 'english' | 'history' | 'ukraineHistory' | 'geography' | 'informatics' | 'literature' | 'economics'
export type ReferenceCardType = 'formula' | 'table' | 'rule' | 'definition' | 'algorithm' | 'scheme' | 'comparison' | 'timeline' | 'map' | 'exception' | 'example' | 'units' | 'quick'
export const referenceCardTypes: Record<ReferenceCardType, SheetText> = {
  formula: l('Формула', 'Формула', 'Formula'), table: l('Таблиця', 'Таблица', 'Table'),
  rule: l('Правило', 'Правило', 'Rule'), definition: l('Визначення', 'Определение', 'Definition'),
  algorithm: l('Алгоритм', 'Алгоритм', 'Algorithm'), scheme: l('Схема', 'Схема', 'Diagram'),
  comparison: l('Порівняння', 'Сравнение', 'Comparison'), timeline: l('Хронологія', 'Хронология', 'Timeline'),
  map: l('Карта', 'Карта', 'Map'), exception: l('Винятки', 'Исключения', 'Exceptions'),
  example: l('Приклад', 'Пример', 'Example'), units: l('Одиниці вимірювання', 'Единицы измерения', 'Units'),
  quick: l('Швидка пам’ятка', 'Быстрая памятка', 'Quick reference'),
}
export interface FormulaRow {
  label: SheetText
  formula?: string
  value?: SheetText
  detail: SheetText
  cardType?: ReferenceCardType
  example?: SheetText
  units?: SheetText
  related?: SheetText
}
export interface CheatSheet {
  id: string
  category: SheetCategory
  kind: 'multiplication' | 'powers' | 'trigonometry' | 'periodic' | 'formulas' | 'worldAtlas' | 'geometryFigures' | 'numberSystems' | 'currencies' | 'anatomySkeleton'
  title: SheetText
  description: SheetText
  preview: string
  rows?: FormulaRow[]
  keywords?: SheetText
  cardTypes?: ReferenceCardType[]
  sources?: { title: string; url: string }[]
}
const f = (uk: string, ru: string, en: string, formula: string, ukDetail: string, ruDetail: string, enDetail: string): FormulaRow =>
  ({ label: l(uk, ru, en), formula, detail: l(ukDetail, ruDetail, enDetail), cardType: 'formula' })

export const sheetCategories: Record<SheetCategory, SheetText> = {
  math: { ...l('Математика', 'Математика', 'Mathematics'), de: 'Mathematik', es: 'Matemáticas' },
  geometry: { ...l('Геометрія', 'Геометрия', 'Geometry'), de: 'Geometrie', es: 'Geometría' },
  physics: { ...l('Фізика', 'Физика', 'Physics'), de: 'Physik', es: 'Física' },
  chemistry: { ...l('Хімія', 'Химия', 'Chemistry'), de: 'Chemie', es: 'Química' },
  biology: l('Біологія', 'Биология', 'Biology'),
  ukrainian: l('Українська мова', 'Украинский язык', 'Ukrainian language'),
  english: l('Англійська мова', 'Английский язык', 'English language'),
  history: l('Всесвітня історія', 'Всемирная история', 'World history'),
  ukraineHistory: l('Історія України', 'История Украины', 'History of Ukraine'),
  geography: l('Географія', 'География', 'Geography'),
  informatics: l('Інформатика', 'Информатика', 'Computer science'),
  literature: l('Література', 'Литература', 'Literature'),
  economics: l('Економіка', 'Экономика', 'Economics'),
}

// Original concise school-level explanations. Conditions and symbols are
// included deliberately: identical letters may mean different quantities.
export const cheatSheets: CheatSheet[] = [
  {
    id: 'multiplication', category: 'math', kind: 'multiplication',
    title: l('Таблиця множення', 'Таблица умножения', 'Multiplication table'),
    description: l('Від 1 до 10 або 12. Натисни на клітинку, щоб побачити приклад.', 'От 1 до 10 или 12. Нажми на ячейку, чтобы увидеть пример.', 'From 1 to 10 or 12. Select a cell to see the calculation.'),
    preview: '7 × 8 = 56',
  },
  {
    id: 'periodic', category: 'chemistry', kind: 'periodic',
    title: l('Таблиця Менделєєва', 'Таблица Менделеева', 'Periodic table'),
    description: l('118 елементів: символи, назви, атомні номери та відносні атомні маси.', '118 элементов: символы, названия, атомные номера и относительные атомные массы.', '118 elements: symbols, names, atomic numbers and relative atomic weights.'),
    preview: 'H · O · Fe · Au',
    sources: [{ title: 'CIAAW · Abridged Standard Atomic Weights 2024', url: 'https://ciaaw.org/abridged-atomic-weights.htm' }],
  },
  {
    id: 'algebra', category: 'math', kind: 'formulas',
    title: l('Алгебра', 'Алгебра', 'Algebra'),
    description: l('Скорочене множення, степені, квадратні рівняння та відсотки.', 'Сокращённое умножение, степени, квадратные уравнения и проценты.', 'Algebraic identities, powers, quadratic equations and percentages.'),
    preview: '(a + b)²',
    rows: [
      f('Квадрат суми', 'Квадрат суммы', 'Square of a sum', '(a+b)^2=a^2+2ab+b^2', 'Подвоєний добуток не можна пропускати.', 'Удвоенное произведение нельзя пропускать.', 'Do not omit the middle term.'),
      f('Квадрат різниці', 'Квадрат разности', 'Square of a difference', '(a-b)^2=a^2-2ab+b^2', 'Останній доданок завжди зі знаком плюс.', 'Последнее слагаемое всегда со знаком плюс.', 'The last term has a plus sign.'),
      f('Різниця квадратів', 'Разность квадратов', 'Difference of squares', 'a^2-b^2=(a-b)(a+b)', 'Для розкладання на множники.', 'Для разложения на множители.', 'Use to factor an expression.'),
      f('Куби', 'Кубы', 'Sum and difference of cubes', 'a^3\\pm b^3=(a\\pm b)(a^2\\mp ab+b^2)', 'Знаки ± та ∓ обирай узгоджено.', 'Знаки ± и ∓ выбирай согласованно.', 'Choose the matching upper or lower signs throughout.'),
      f('Степені', 'Степени', 'Powers', 'a^m a^n=a^{m+n},\\quad (a^m)^n=a^{mn}', 'Для цілих показників; основа a ≠ 0, якщо є від’ємні показники.', 'Для целых показателей; основание a ≠ 0 при отрицательных показателях.', 'Integer exponents; a must be nonzero for negative exponents.'),
      f('Квадратне рівняння', 'Квадратное уравнение', 'Quadratic equation', 'D=b^2-4ac,\\quad x_{1,2}=\\frac{-b\\pm\\sqrt D}{2a}', 'ax² + bx + c = 0; a ≠ 0. При D < 0 дійсних коренів немає.', 'ax² + bx + c = 0; a ≠ 0. При D < 0 действительных корней нет.', 'ax² + bx + c = 0; a ≠ 0. There are no real roots when D < 0.'),
      f('Теорема Вієта', 'Теорема Виета', 'Vieta’s formulas', 'x_1+x_2=-\\frac ba,\\quad x_1x_2=\\frac ca', 'Для коренів ax² + bx + c = 0, a ≠ 0.', 'Для корней ax² + bx + c = 0, a ≠ 0.', 'For the roots of ax² + bx + c = 0, with a ≠ 0.'),
      f('Відсоток від числа', 'Процент от числа', 'Percentage of a number', 'b=\\frac{ap}{100}', 'a — число, p — кількість відсотків, b — результат.', 'a — число, p — количество процентов, b — результат.', 'a is the number, p the percentage, b the result.'),
    ],
  },
  {
    id: 'geometry', category: 'geometry', kind: 'formulas',
    title: l('Геометрія', 'Геометрия', 'Geometry'),
    description: l('Площі, периметри, об’єми та теорема Піфагора.', 'Площади, периметры, объёмы и теорема Пифагора.', 'Areas, perimeters, volumes and the Pythagorean theorem.'),
    preview: 'S = πr²',
    rows: [
      f('Прямокутник', 'Прямоугольник', 'Rectangle', 'S=ab,\\quad P=2(a+b)', 'a, b — довжини сторін.', 'a, b — длины сторон.', 'a and b are side lengths.'),
      f('Трикутник', 'Треугольник', 'Triangle', 'S=\\frac{ah}{2}', 'h — висота, проведена до сторони a.', 'h — высота, проведённая к стороне a.', 'h is the perpendicular height to base a.'),
      f('Паралелограм', 'Параллелограмм', 'Parallelogram', 'S=ah', 'h — висота до основи a, не похила сторона.', 'h — высота к основанию a, не наклонная сторона.', 'h is the height to base a, not a sloping side.'),
      f('Трапеція', 'Трапеция', 'Trapezoid', 'S=\\frac{(a+b)h}{2}', 'a, b — паралельні основи; h — висота.', 'a, b — параллельные основания; h — высота.', 'a and b are the parallel bases; h is the height.'),
      f('Коло та круг', 'Окружность и круг', 'Circle', 'L=2\\pi r,\\quad S=\\pi r^2', 'r — радіус; L — довжина кола; S — площа круга.', 'r — радиус; L — длина окружности; S — площадь круга.', 'r is the radius, L the circumference, S the area.'),
      f('Теорема Піфагора', 'Теорема Пифагора', 'Pythagorean theorem', 'c^2=a^2+b^2', 'Лише для прямокутного трикутника; c — гіпотенуза.', 'Только для прямоугольного треугольника; c — гипотенуза.', 'For a right triangle only; c is the hypotenuse.'),
      f('Прямокутний паралелепіпед', 'Прямоугольный параллелепипед', 'Rectangular prism', 'V=abc', 'a, b, c — три виміри. Об’єм у кубічних одиницях.', 'a, b, c — три измерения. Объём в кубических единицах.', 'a, b and c are the dimensions. Volume uses cubic units.'),
      f('Циліндр і куля', 'Цилиндр и шар', 'Cylinder and sphere', 'V_{\\mathrm{cyl}}=\\pi r^2h,\\quad V_{\\mathrm{sphere}}=\\frac43\\pi r^3', 'r — радіус; h — висота циліндра.', 'r — радиус; h — высота цилиндра.', 'r is the radius; h is the cylinder height.'),
    ],
  },
  {
    id: 'powers', category: 'math', kind: 'powers',
    title: l('Квадрати та куби', 'Квадраты и кубы', 'Squares and cubes'),
    description: l('Готова таблиця n² та n³ для чисел від 1 до 30.', 'Готовая таблица n² и n³ для чисел от 1 до 30.', 'A table of n² and n³ for the numbers 1 to 30.'),
    preview: '12² = 144',
  },
  {
    id: 'trigonometry', category: 'math', kind: 'trigonometry',
    title: l('Тригонометрія', 'Тригонометрия', 'Trigonometry'),
    description: l('Синус, косинус і тангенс основних кутів. Градуси та радіани.', 'Синус, косинус и тангенс основных углов. Градусы и радианы.', 'Sine, cosine and tangent of common angles, in degrees and radians.'),
    preview: 'sin² α + cos² α = 1',
  },
  {
    id: 'mechanics', category: 'physics', kind: 'formulas',
    title: l('Механіка', 'Механика', 'Mechanics'),
    description: l('Рух, сила, тиск, робота та енергія. Позначення й умови застосування.', 'Движение, сила, давление, работа и энергия. Обозначения и условия применения.', 'Motion, force, pressure, work and energy, with symbols and conditions.'),
    preview: 'F = ma',
    rows: [
      f('Рівномірний рух', 'Равномерное движение', 'Uniform motion', 'v=\\frac{s}{t},\\quad s=vt', 'v — стала швидкість (м/с), s — шлях (м), t — час (с), t > 0.', 'v — постоянная скорость (м/с), s — путь (м), t — время (с), t > 0.', 'v is constant speed (m/s), s distance (m), t time (s), t > 0.'),
      f('Стале прискорення', 'Постоянное ускорение', 'Constant acceleration', 'v=v_0+at,\\quad \\Delta x=v_0t+\\frac{at^2}{2}', 'Одновимірний рух; a — стала проєкція прискорення (м/с²).', 'Одномерное движение; a — постоянная проекция ускорения (м/с²).', 'One-dimensional motion; a is a constant signed acceleration (m/s²).'),
      f('Другий закон Ньютона', 'Второй закон Ньютона', 'Newton’s second law', '\\sum\\vec F=m\\vec a', 'Рівнодійна сил у ньютонах; m у кг. Інерціальна система, стала маса.', 'Равнодействующая сил в ньютонах; m в кг. Инерциальная система, постоянная масса.', 'Net force in newtons; m in kg. Inertial frame and constant mass.'),
      f('Сила тяжіння', 'Сила тяжести', 'Gravitational force near Earth', 'F_g=mg', 'Поблизу поверхні Землі: g ≈ 9,81 м/с²; у задачі може бути g ≈ 10.', 'У поверхности Земли: g ≈ 9,81 м/с²; в задаче может быть g ≈ 10.', 'Near Earth’s surface: g ≈ 9.81 m/s²; a problem may specify g ≈ 10.'),
      f('Густина й тиск', 'Плотность и давление', 'Density and pressure', '\\rho=\\frac mV,\\quad p=\\frac{F_\\perp}{S}', 'ρ у кг/м³; p у Па; F⊥ — перпендикулярна сила, S — площа контакту.', 'ρ в кг/м³; p в Па; F⊥ — перпендикулярная сила, S — площадь контакта.', 'ρ in kg/m³; p in Pa; F⊥ is normal force and S contact area.'),
      f('Робота й потужність', 'Работа и мощность', 'Work and power', 'A=Fs\\cos\\alpha,\\quad P=\\frac At', 'Стала сила; α — кут між силою та переміщенням. A у Дж, середня P у Вт.', 'Постоянная сила; α — угол между силой и перемещением. A в Дж, средняя P в Вт.', 'Constant force; α is the angle to displacement. A in J, average P in W.'),
      f('Кінетична енергія', 'Кинетическая энергия', 'Kinetic energy', 'E_k=\\frac{mv^2}{2}', 'm у кг, v у м/с, E у Дж. Для швидкостей значно менших за швидкість світла.', 'm в кг, v в м/с, E в Дж. Для скоростей значительно меньше скорости света.', 'm in kg, v in m/s, E in J. Speeds must be much smaller than the speed of light.'),
      f('Потенціальна енергія', 'Потенциальная энергия', 'Gravitational potential energy', 'E_p=mgh', 'h — висота від обраного нульового рівня; g вважаємо сталим.', 'h — высота от выбранного нулевого уровня; g считаем постоянным.', 'h is height above the chosen zero level; g is treated as constant.'),
    ],
  },
  {
    id: 'electricity', category: 'physics', kind: 'formulas',
    title: l('Електрика', 'Электричество', 'Electricity'),
    description: l('Закон Ома, опір, з’єднання провідників і потужність струму.', 'Закон Ома, сопротивление, соединения проводников и мощность тока.', 'Ohm’s law, resistance, circuit connections and electrical power.'),
    preview: 'I = U / R',
    sources: [{ title: 'OpenStax · Ohm’s law', url: 'https://openstax.org/books/university-physics-volume-2/pages/9-4-ohms-law' }],
    rows: [
      f('Сила струму', 'Сила тока', 'Current', 'I=\\frac qt', 'Середній струм: q — заряд (Кл), t — час (с), I — ампери.', 'Средний ток: q — заряд (Кл), t — время (с), I — амперы.', 'Average current: charge q in C, time t in s, current I in A.'),
      f('Закон Ома', 'Закон Ома', 'Ohm’s law', 'I=\\frac UR', 'U — напруга (В), R — опір (Ом). Для омічного провідника за незмінних умов.', 'U — напряжение (В), R — сопротивление (Ом). Для омического проводника при неизменных условиях.', 'U is voltage (V), R resistance (Ω). For an ohmic conductor under unchanged conditions.'),
      f('Опір провідника', 'Сопротивление проводника', 'Wire resistance', 'R=\\rho\\frac lS', 'Однорідний провідник: l — довжина, S — переріз, ρ — питомий опір (Ом·м).', 'Однородный проводник: l — длина, S — сечение, ρ — удельное сопротивление (Ом·м).', 'Uniform wire: l length, S cross-sectional area, ρ resistivity (Ω·m).'),
      f('Послідовне з’єднання', 'Последовательное соединение', 'Series connection', 'R=R_1+R_2,\\quad I=I_1=I_2', 'Для двох резисторів; напруги додаються: U = U₁ + U₂.', 'Для двух резисторов; напряжения складываются: U = U₁ + U₂.', 'Two resistors; voltages add: U = U₁ + U₂.'),
      f('Паралельне з’єднання', 'Параллельное соединение', 'Parallel connection', '\\frac1R=\\frac1{R_1}+\\frac1{R_2}', 'U = U₁ = U₂; I = I₁ + I₂. Опори додатні.', 'U = U₁ = U₂; I = I₁ + I₂. Сопротивления положительные.', 'U = U₁ = U₂; I = I₁ + I₂. Resistances are positive.'),
      f('Потужність', 'Мощность', 'Electrical power', 'P=UI=I^2R=\\frac{U^2}{R}', 'P у Вт. Для постійного струму; останні дві форми — для резистора.', 'P в Вт. Для постоянного тока; последние две формы — для резистора.', 'P in W. Direct current; the last two forms apply to a resistor.'),
      f('Теплота струму', 'Теплота тока', 'Joule heating', 'Q=I^2Rt', 'Сталі I та R; t у секундах; Q у джоулях.', 'Постоянные I и R; t в секундах; Q в джоулях.', 'Constant I and R; t in seconds and Q in joules.'),
    ],
  },
  {
    id: 'heat', category: 'physics', kind: 'formulas',
    title: l('Теплові явища', 'Тепловые явления', 'Heat and gases'),
    description: l('Нагрівання, плавлення, пароутворення та ідеальний газ.', 'Нагревание, плавление, парообразование и идеальный газ.', 'Heating, melting, vaporization and the ideal gas law.'),
    preview: 'Q = cmΔT',
    rows: [
      f('Нагрівання', 'Нагревание', 'Heating', 'Q=cm\\Delta T', 'Без зміни агрегатного стану. c у Дж/(кг·К), m у кг; ΔT у К або °C.', 'Без изменения агрегатного состояния. c в Дж/(кг·К), m в кг; ΔT в К или °C.', 'No phase change. c in J/(kg·K), m in kg; ΔT in K or °C.'),
      f('Плавлення', 'Плавление', 'Melting', 'Q=\\lambda m', 'При температурі плавлення; λ — питома теплота плавлення (Дж/кг).', 'При температуре плавления; λ — удельная теплота плавления (Дж/кг).', 'At the melting temperature; λ is specific latent heat of fusion (J/kg).'),
      f('Пароутворення', 'Парообразование', 'Vaporization', 'Q=Lm', 'L — питома теплота пароутворення (Дж/кг) за заданих умов.', 'L — удельная теплота парообразования (Дж/кг) при заданных условиях.', 'L is specific latent heat of vaporization (J/kg) at the specified conditions.'),
      f('Шкала Кельвіна', 'Шкала Кельвина', 'Kelvin scale', 'T=t_{\\mathrm{C}}+273.15', 'T — температура у К; tC — числове значення температури у °C.', 'T — температура в К; tC — числовое значение температуры в °C.', 'T is temperature in K; tC is its numerical value in °C.'),
      f('Ідеальний газ', 'Идеальный газ', 'Ideal gas law', 'pV=nRT', 'p у Па, V у м³, n у моль, T у К. R ≈ 8,314 Дж/(моль·К).', 'p в Па, V в м³, n в моль, T в К. R ≈ 8,314 Дж/(моль·К).', 'p in Pa, V in m³, n in mol, T in K. R ≈ 8.314 J/(mol·K).'),
      f('ККД', 'КПД', 'Efficiency', '\\eta=\\frac{E_{\\mathrm{useful}}}{E_{\\mathrm{input}}}\\cdot100\\%', 'Корисна енергія / витрачена енергія. Обидві — в однакових одиницях.', 'Полезная энергия / затраченная энергия. Обе — в одинаковых единицах.', 'Useful energy divided by input energy, expressed in the same units.'),
    ],
  },
  {
    id: 'chemistry', category: 'chemistry', kind: 'formulas',
    title: l('Формули з хімії', 'Формулы по химии', 'Chemistry formulas'),
    description: l('Кількість речовини, молярна маса, концентрація та масова частка.', 'Количество вещества, молярная масса, концентрация и массовая доля.', 'Amount of substance, molar mass, concentration and mass fraction.'),
    preview: 'n = m / M',
    sources: [{ title: 'NIST · SI defining constants', url: 'https://www.nist.gov/pml/special-publication-330/sp-330-section-2' }],
    rows: [
      f('Кількість речовини', 'Количество вещества', 'Amount of substance', 'n=\\frac mM', 'n у моль; якщо m у г, то M у г/моль.', 'n в моль; если m в г, то M в г/моль.', 'n in mol; if m is in g, M must be in g/mol.'),
      f('Число частинок', 'Число частиц', 'Number of particles', 'N=nN_A', 'NA = 6,02214076 × 10²³ моль⁻¹ (точно). Вкажи тип частинок: атоми, молекули тощо.', 'NA = 6,02214076 × 10²³ моль⁻¹ (точно). Укажи тип частиц: атомы, молекулы и т. д.', 'NA = 6.02214076 × 10²³ mol⁻¹ (exact). Specify the particles: atoms, molecules, etc.'),
      f('Молярна маса', 'Молярная масса', 'Molar mass', 'M=\\frac mn', 'Для шкільних обчислень M у г/моль чисельно приблизно дорівнює сумі Ar атомів у формулі.', 'Для школьных расчётов M в г/моль численно примерно равна сумме Ar атомов в формуле.', 'For school calculations, M in g/mol is approximately the sum of atomic weights in the formula.'),
      f('Масова частка', 'Массовая доля', 'Mass fraction', 'w=\\frac{m_{\\mathrm{solute}}}{m_{\\mathrm{solution}}}', 'Маса розчину = маса речовини + маса розчинника. Для відсотків помнож w на 100%.', 'Масса раствора = масса вещества + масса растворителя. Для процентов умножь w на 100%.', 'Solution mass = solute mass + solvent mass. Multiply w by 100% for a percentage.'),
      f('Молярна концентрація', 'Молярная концентрация', 'Amount concentration', 'c=\\frac nV', 'Якщо V у літрах, c — у моль/л. V — об’єм усього розчину.', 'Если V в литрах, c — в моль/л. V — объём всего раствора.', 'If V is in litres, c is in mol/L. V is the volume of the entire solution.'),
      f('Молярний об’єм газу', 'Молярный объём газа', 'Molar volume of a gas', 'n=\\frac{V}{V_m}', 'Для ідеального газу при 0 °C і 101,325 кПа: Vm ≈ 22,414 л/моль. За інших умов значення інше.', 'Для идеального газа при 0 °C и 101,325 кПа: Vm ≈ 22,414 л/моль. При других условиях значение другое.', 'For an ideal gas at 0 °C and 101.325 kPa: Vm ≈ 22.414 L/mol. It changes with conditions.'),
      f('Розведення розчину', 'Разбавление раствора', 'Dilution', 'c_1V_1=c_2V_2', 'Кількість розчиненої речовини не змінюється; реакції та втрат немає. Одиниці узгоджені.', 'Количество растворённого вещества не меняется; реакции и потерь нет. Единицы согласованы.', 'Solute amount is conserved, with no reaction or loss. Use consistent units.'),
    ],
  },
  {
    id: 'units', category: 'physics', kind: 'formulas',
    title: l('Одиниці та переведення', 'Единицы и перевод', 'Units and conversions'),
    description: l('Довжина, площа, об’єм, маса, швидкість і префікси SI.', 'Длина, площадь, объём, масса, скорость и приставки SI.', 'Length, area, volume, mass, speed and SI prefixes.'),
    preview: '1 м/с = 3,6 км/год',
    rows: [
      f('Довжина', 'Длина', 'Length', '1\\,\\mathrm{km}=10^3\\,\\mathrm m,\\quad 1\\,\\mathrm{cm}=10^{-2}\\,\\mathrm m', '1 мм = 10⁻³ м.', '1 мм = 10⁻³ м.', '1 mm = 10⁻³ m.'),
      f('Площа', 'Площадь', 'Area', '1\\,\\mathrm{m}^2=10^4\\,\\mathrm{cm}^2', 'Множник для довжини треба піднести до квадрата.', 'Множитель для длины нужно возвести в квадрат.', 'Square the length conversion factor.'),
      f('Об’єм', 'Объём', 'Volume', '1\\,\\mathrm{m}^3=10^3\\,\\mathrm L,\\quad 1\\,\\mathrm{mL}=1\\,\\mathrm{cm}^3', '1 л = 1 дм³ = 10⁻³ м³.', '1 л = 1 дм³ = 10⁻³ м³.', '1 L = 1 dm³ = 10⁻³ m³.'),
      f('Маса', 'Масса', 'Mass', '1\\,\\mathrm{kg}=10^3\\,\\mathrm g,\\quad 1\\,\\mathrm g=10^3\\,\\mathrm{mg}', '1 тонна = 1000 кг.', '1 тонна = 1000 кг.', '1 tonne = 1000 kg.'),
      f('Швидкість', 'Скорость', 'Speed', '1\\,\\mathrm{m/s}=3.6\\,\\mathrm{km/h}', 'Із км/год у м/с — поділи на 3,6; назад — помнож.', 'Из км/ч в м/с — раздели на 3,6; обратно — умножь.', 'Divide km/h by 3.6 to get m/s; multiply for the reverse.'),
      f('Час', 'Время', 'Time', '1\\,\\mathrm h=60\\,\\mathrm{min}=3600\\,\\mathrm s', 'У формулах SI час зазвичай у секундах.', 'В формулах SI время обычно в секундах.', 'SI formulas usually use seconds.'),
      f('Префікси SI', 'Приставки SI', 'SI prefixes', '\\mathrm{k}=10^3,\\quad\\mathrm{M}=10^6,\\quad\\mathrm{m}=10^{-3},\\quad\\mu=10^{-6}', 'Кіло, мега, мілі, мікро. Регістр літери важливий: M ≠ m.', 'Кило, мега, милли, микро. Регистр буквы важен: M ≠ m.', 'Kilo, mega, milli, micro. Letter case matters: M ≠ m.'),
    ],
  },
  ...extendedCheatSheets,
  {
    id: 'anatomy-skeleton', category: 'biology', kind: 'anatomySkeleton', preview: '3D · Anatomy',
    title: l('Анатомія · 3D-атлас', 'Анатомия · 3D-атлас', 'Anatomy · 3D atlas'),
    description: l('Скелет і добірка м’язів: перемикай шари, обирай частини й досліджуй будову та рухи.', 'Скелет и подборка мышц: переключай слои, выбирай части и изучай строение и движения.', 'Skeleton and selected muscles: switch layers, select parts and explore structure and actions.'),
    keywords: l('біологія анатомія скелет кістки череп хребет стегнова м’язи біцепс трицепс дельтоподібний рух', 'биология анатомия скелет кости череп позвоночник бедренная мышцы бицепс трицепс дельтовидная движение', 'biology anatomy skeleton bones skull spine femur muscles biceps triceps deltoid movement'),
    cardTypes: ['scheme', 'definition'],
  },
]

const ohmCard = cheatSheets.find((sheet) => sheet.id === 'electricity')?.rows?.[1]
if (ohmCard) {
  ohmCard.example = l('U = 12 В, R = 6 Ом → I = 2 А.', 'U = 12 В, R = 6 Ом → I = 2 А.', 'U = 12 V, R = 6 Ω → I = 2 A.')
  ohmCard.units = l('U — вольт (В), I — ампер (А), R — ом (Ом).', 'U — вольт (В), I — ампер (А), R — ом (Ом).', 'U — volt (V), I — ampere (A), R — ohm (Ω).')
  ohmCard.related = l('Потужність P = UI; послідовне й паралельне з’єднання.', 'Мощность P = UI; последовательное и параллельное соединение.', 'Power P = UI; series and parallel connections.')
}

export function searchCheatSheets(query: string, category: SheetCategory | 'all') {
  const tokens = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return cheatSheets.filter((sheet) => {
    if (category !== 'all' && sheet.category !== category) return false
    const haystack = [
      ...Object.values(sheet.title), ...Object.values(sheet.description),
      ...Object.values(sheet.keywords ?? {}),
      ...Object.values(sheetCategories[sheet.category]), sheet.preview,
      ...(sheet.rows ?? []).flatMap((row) => [...Object.values(row.label), row.formula ?? '', ...Object.values(row.value ?? {}), ...Object.values(row.detail)]),
    ].join(' ').toLocaleLowerCase()
    return tokens.every((token) => haystack.includes(token))
  })
}
