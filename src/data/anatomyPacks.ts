import {skeleton,anatomyRegions,boneTypes,boneRole,type SkeletonPart} from './anatomyCatalog'
import {anatomyMuscles} from './anatomyMuscles.generated'
import {anatomyOrgans} from './anatomyOrgans.generated'
import {anatomyNervous} from './anatomyNervous.generated'
import {organInfo,nervousInfo,organRegions,nervousRegions} from './anatomyOrganInfo'
import type {SheetText} from './cheatSheets'
export type AnatomyLayer='skeleton'|'muscles'|'organs'|'nervous'
export interface AtlasPart {
 id:string; label:SheetText; sourceName:string; region:string; kind:string;side:'right'|'left'|null
 location:SheetText; category:SheetText; group:SheetText; role:SheetText; source:string
 mechanism?:SheetText;related?:readonly string[];variant?:string
}
const t=(uk:string,ru:string,en:string):SheetText=>({uk,ru,en})
const upper='https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs'
const lower='https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs'
type MuscleKind=typeof anatomyMuscles.parts[number]['kind']
// Concise learning notes, checked against OpenStax A&P 2e, §§11.5–11.6.
// Actions describe the named muscle as a whole; a selected head is not an
// independent muscle. No rigged motion or individual-fibre simulation is implied.
const muscleInfo:Record<MuscleKind,{location:SheetText;role:SheetText}>={
 deltoid:{location:t('Навколо плечового суглоба.','Вокруг плечевого сустава.','Around the shoulder joint.'),role:t('Відводить руку. Передні пучки допомагають підняти її вперед, задні — відвести назад.','Отводит руку. Передние пучки помогают поднять её вперёд, задние — отвести назад.','Abducts the arm; anterior fibres assist forward lifting, posterior fibres assist backward movement.')},
 trapezius:{location:t('Задня поверхня шиї та верх спини.','Задняя поверхность шеи и верх спины.','Back of the neck and upper back.'),role:t('Різні частини піднімають, опускають або зближують лопатки та беруть участь у їхньому обертанні.','Разные части поднимают, опускают или сближают лопатки и участвуют в их вращении.','Its different parts elevate, depress or retract the scapula and contribute to scapular rotation.')},
 'biceps brachii':{location:t('Спереду плеча; має довгу й коротку головки.','Спереди плеча; имеет длинную и короткую головки.','Front of the upper arm; long and short heads.'),role:t('Згинає лікоть і повертає передпліччя долонею вперед або догори — супінація.','Сгибает локоть и поворачивает предплечье ладонью вперёд или вверх — супинация.','Flexes the elbow and supinates the forearm, turning the palm forwards or upwards.')},
 'triceps brachii':{location:t('Ззаду плеча; три головки.','Сзади плеча; три головки.','Back of the upper arm; three heads.'),role:t('Розгинає лікоть, випрямляючи передпліччя. Довга головка також перетинає плечовий суглоб.','Разгибает локоть, выпрямляя предплечье. Длинная головка также пересекает плечевой сустав.','Extends the elbow to straighten the forearm. Its long head also crosses the shoulder.')},
 brachialis:{location:t('Спереду плеча, глибше від біцепса.','Спереди плеча, глубже бицепса.','Front of the upper arm, deep to biceps.'),role:t('Згинає передпліччя в лікті.','Сгибает предплечье в локте.','Flexes the forearm at the elbow.')},
 coracobrachialis:{location:t('Від дзьобоподібного відростка лопатки до плечової кістки.','От клювовидного отростка лопатки к плечевой кости.','From the scapular coracoid process to the humerus.'),role:t('Допомагає згинати та приводити руку в плечовому суглобі.','Помогает сгибать и приводить руку в плечевом суставе.','Assists shoulder flexion and adduction.')},
 'pectoralis major':{location:t('Поверхневий м’яз спереду грудної клітки.','Поверхностная мышца спереди грудной клетки.','Superficial muscle on the front of the chest.'),role:t('Приводить і повертає руку всередину. Ключична частина допомагає піднімати руку вперед.','Приводит и поворачивает руку внутрь. Ключичная часть помогает поднимать руку вперёд.','Adducts and medially rotates the arm; its clavicular part assists forward lifting.')},
 'serratus anterior':{location:t('Бічна стінка грудної клітки, від ребер до лопатки.','Боковая стенка грудной клетки, от рёбер к лопатке.','Lateral chest wall, spanning ribs to scapula.'),role:t('Висуває лопатку вперед і утримує її біля грудної клітки.','Выдвигает лопатку вперёд и удерживает её у грудной клетки.','Protracts the scapula and holds it against the chest wall.')},
 'gluteus maximus':{location:t('Поверхневий шар сідничної ділянки.','Поверхностный слой ягодичной области.','Superficial gluteal region.'),role:t('Розгинає стегно: бере участь у вставанні та підйомі сходами.','Разгибает бедро: участвует во вставании и подъёме по лестнице.','Extends the hip, contributing to standing up and climbing stairs.')},
 'gluteus medius':{location:t('Збоку таза, частково під великим сідничним м’язом.','Сбоку таза, частично под большой ягодичной мышцей.','Lateral pelvis, partly beneath gluteus maximus.'),role:t('Відводить стегно та допомагає утримувати таз під час опори на одну ногу.','Отводит бедро и помогает удерживать таз при опоре на одну ногу.','Abducts the hip and helps stabilise the pelvis during single-leg support.')},
 'rectus femoris':{location:t('Спереду стегна; частина чотириголового м’яза.','Спереди бедра; часть четырёхглавой мышцы.','Front of the thigh; a quadriceps muscle.'),role:t('Розгинає коліно й допомагає згинати стегно.','Разгибает колено и помогает сгибать бедро.','Extends the knee and assists hip flexion.')},
 gastrocnemius:{location:t('Поверхнево ззаду гомілки; дві головки.','Поверхностно сзади голени; две головки.','Superficial posterior lower leg; two heads.'),role:t('Виконує підошовне згинання стопи та допомагає згинати коліно.','Выполняет подошвенное сгибание стопы и помогает сгибать колено.','Plantarflexes the ankle and assists knee flexion.')},
 soleus:{location:t('Ззаду гомілки, глибше від литкового м’яза.','Сзади голени, глубже икроножной мышцы.','Posterior lower leg, deep to gastrocnemius.'),role:t('Виконує підошовне згинання стопи, допомагає підтримувати позу стоячи.','Выполняет подошвенное сгибание стопы, помогает поддерживать позу стоя.','Plantarflexes the ankle and contributes to standing posture.')},
 'tibialis anterior':{location:t('Спереду гомілки, поруч із великогомілковою кісткою.','Спереди голени, рядом с большеберцовой костью.','Anterior lower leg, next to the tibia.'),role:t('Піднімає передню частину стопи та повертає підошву всередину.','Поднимает переднюю часть стопы и поворачивает подошву внутрь.','Dorsiflexes the ankle and inverts the foot.')},
}
const bonePart=(part:SkeletonPart):AtlasPart=>({...part,location:anatomyRegions[part.region],category:boneTypes[part.type],group:['skull','spine','chest'].includes(part.region)?t('Осьовий скелет','Осевой скелет','Axial skeleton'):t('Скелет кінцівок та їхніх поясів','Скелет конечностей и их поясов','Appendicular skeleton'),role:boneRole(part),source:'https://training.seer.cancer.gov/anatomy/skeletal/divisions/'})
export const anatomyPacks={
 organs:{...anatomyOrgans,path:'anatomy-organs-v1',parts:anatomyOrgans.parts.map((part):AtlasPart=>({...part,...organInfo[part.kind],category:t('Орган / анатомічна структура','Орган / анатомическая структура','Organ / anatomical structure'),group:organRegions[part.region]})),regions:organRegions},
 nervous:{...anatomyNervous,path:'anatomy-nervous-v1',parts:anatomyNervous.parts.map((part):AtlasPart=>({...part,...nervousInfo[part.kind],category:t('Структура нервової системи','Структура нервной системы','Nervous system structure'),group:nervousRegions[part.region]})),regions:nervousRegions},
 skeleton:{...skeleton,path:'anatomy-skeleton-v1',parts:skeleton.parts.map(bonePart),regions:anatomyRegions as Record<string,SheetText>},
 muscles:{...anatomyMuscles,path:'anatomy-muscles-v1',parts:anatomyMuscles.parts.map((part):AtlasPart=>({...part,...muscleInfo[part.kind],category:t('Скелетний м’яз','Скелетная мышца','Skeletal muscle'),group:t(part.label.uk.split(' · ')[0],part.label.ru.split(' · ')[0],part.kind),source:['legs','pelvis'].includes(part.region)?lower:upper})),regions:{arms:t('Плече й руки','Плечо и руки','Shoulder & arms'),spine:t('Спина та шия','Спина и шея','Back & neck'),chest:t('Грудна клітка','Грудная клетка','Chest'),pelvis:t('Сіднична ділянка','Ягодичная область','Gluteal region'),legs:t('Стегно та гомілка','Бедро и голень','Thigh & lower leg')} as Record<string,SheetText>},
}
export function searchAnatomy(layer:AnatomyLayer,query:string,region:string){
 const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
 return anatomyPacks[layer].parts.filter(part=>(region==='all'||part.region===region)&&terms.every(term=>`${part.id} ${part.label.uk} ${part.label.ru} ${part.label.en}`.toLocaleLowerCase().includes(term)))
}
