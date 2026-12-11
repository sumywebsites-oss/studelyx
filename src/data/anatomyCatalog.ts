import type { Language } from '../types'
import type { SheetText } from './cheatSheets'
import { anatomySkeleton } from './anatomySkeleton.generated'

export const skeleton = anatomySkeleton
export type SkeletonPart = typeof skeleton.parts[number]
export type AnatomyRegion = SkeletonPart['region']
const t = (uk: string, ru: string, en: string): SheetText => ({ uk, ru, en })
export const anatomyText = (language: Language, text: SheetText) => text[language] ?? text.en
export const anatomyRegions: Record<AnatomyRegion, SheetText> = {
  skull: t('Череп і під’язикова кістка', 'Череп и подъязычная кость', 'Skull & hyoid'), spine: t('Хребет', 'Позвоночник', 'Spine'), chest: t('Грудна клітка', 'Грудная клетка', 'Thorax'),
  arms: t('Плечовий пояс і руки', 'Плечевой пояс и руки', 'Shoulder girdle & arms'), hands: t('Кисті', 'Кисти', 'Hands'), pelvis: t('Таз', 'Таз', 'Pelvis'), legs: t('Ноги', 'Ноги', 'Legs'), feet: t('Стопи', 'Стопы', 'Feet'),
}
export const boneTypes: Record<SkeletonPart['type'], SheetText> = {
  long: t('Довга кістка', 'Длинная кость', 'Long bone'), short: t('Коротка кістка', 'Короткая кость', 'Short bone'), flat: t('Плоска кістка', 'Плоская кость', 'Flat bone'), irregular: t('Кістка неправильної форми', 'Кость неправильной формы', 'Irregular bone'), sesamoid: t('Сесамоподібна кістка', 'Сесамовидная кость', 'Sesamoid bone'),
}
const regionRoles: Record<AnatomyRegion, SheetText> = {
  skull: t('Кістки черепа захищають головний мозок і формують основу обличчя.', 'Кости черепа защищают головной мозг и формируют основу лица.', 'Skull bones protect the brain and form the framework of the face.'),
  spine: t('Хребці підтримують тулуб і утворюють канал навколо спинного мозку. Рухи між ними забезпечують гнучкість хребта.', 'Позвонки поддерживают туловище и образуют канал вокруг спинного мозга. Движения между ними обеспечивают гибкость позвоночника.', 'Vertebrae support the trunk and form a canal around the spinal cord. Movement between them gives the spine flexibility.'),
  chest: t('Ребра та грудина утворюють захисний каркас грудної клітки. Ребра рухаються під час дихання.', 'Рёбра и грудина образуют защитный каркас грудной клетки. Рёбра движутся при дыхании.', 'Ribs and sternum form the protective thoracic framework. Ribs move during breathing.'),
  arms: t('Кістки цього відділу утворюють опору та важелі для рухів верхньої кінцівки, з’єднуючись суглобами.', 'Кости этого отдела образуют опору и рычаги для движений верхней конечности, соединяясь суставами.', 'These bones form the supports and levers of the upper limb and meet at joints.'),
  hands: t('Кістки зап’ястка, п’ястка та пальців забезпечують опору кисті й точні рухи під час захоплення предметів.', 'Кости запястья, пясти и пальцев обеспечивают опору кисти и точные движения при захвате предметов.', 'Carpals, metacarpals and finger bones support the hand and allow precise grasping movements.'),
  pelvis: t('Тазові кістки разом із крижами передають вагу тулуба нижнім кінцівкам та оточують органи таза.', 'Тазовые кости вместе с крестцом передают вес туловища нижним конечностям и окружают органы таза.', 'The hip bones and sacrum transmit trunk weight to the lower limbs and surround the pelvic organs.'),
  legs: t('Кістки нижньої кінцівки беруть участь в опорі та пересуванні. М’язи діють на них через сухожилки.', 'Кости нижней конечности участвуют в опоре и передвижении. Мышцы действуют на них через сухожилия.', 'Lower-limb bones support standing and locomotion. Muscles act on them through tendons.'),
  feet: t('Кістки стопи формують опору й склепіння та допомагають розподіляти навантаження під час стояння і ходьби.', 'Кости стопы формируют опору и своды и помогают распределять нагрузку при стоянии и ходьбе.', 'Foot bones form the supporting arches and distribute loads during standing and walking.'),
}
const specialRoles: Record<string, SheetText> = {
  'hyoid bone': t('Підтримує язик і слугує місцем прикріплення м’язів, що беруть участь у ковтанні та мовленні.', 'Поддерживает язык и служит местом прикрепления мышц, участвующих в глотании и речи.', 'Supports the tongue and anchors muscles involved in swallowing and speech.'),
  mandible: t('Рухома нижня щелепа несе нижні зуби та бере участь у жуванні й мовленні.', 'Подвижная нижняя челюсть несёт нижние зубы и участвует в жевании и речи.', 'The movable lower jaw carries the lower teeth and participates in chewing and speech.'),
  sacrum: t('У дорослого утворене зрощеними крижовими хребцями. З’єднує хребет із тазом.', 'У взрослого образован сросшимися крестцовыми позвонками. Соединяет позвоночник с тазом.', 'Formed by fused sacral vertebrae in adults; connects the spine to the pelvis.'),
  atlas: t('Перший шийний хребець підтримує череп і бере участь у кивальних рухах голови.', 'Первый шейный позвонок поддерживает череп и участвует в кивательных движениях головы.', 'The first cervical vertebra supports the skull and helps permit nodding.'),
  axis: t('Другий шийний хребець має зубоподібний відросток, навколо якого атлант може обертатися разом із головою.', 'Второй шейный позвонок имеет зубовидный отросток, вокруг которого атлант может вращаться вместе с головой.', 'The second cervical vertebra has a dens, around which the atlas and head can rotate.'),
  patella: t('Міститься в сухожилку чотириголового м’яза стегна. Захищає передню частину коліна й покращує важіль розгинання.', 'Расположен в сухожилии четырёхглавой мышцы бедра. Защищает переднюю часть колена и улучшает рычаг разгибания.', 'Within the quadriceps tendon; protects the front of the knee and improves the leverage of extension.'),
  fibula: t('Тонша бічна кістка гомілки. Слугує місцем прикріплення м’язів і бере участь у стабілізації гомілковостопного суглоба.', 'Более тонкая боковая кость голени. Служит местом прикрепления мышц и участвует в стабилизации голеностопного сустава.', 'The slender lateral lower-leg bone; anchors muscles and helps stabilise the ankle.'),
}
export function boneRole(part: SkeletonPart) { return specialRoles[part.kind] ?? regionRoles[part.region] }
export function searchSkeleton(query: string, region: AnatomyRegion | 'all') {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return skeleton.parts.filter(part => (region === 'all' || part.region === region) && terms.every(term => `${part.id} ${part.label.uk} ${part.label.ru} ${part.label.en}`.toLocaleLowerCase().includes(term)))
}
