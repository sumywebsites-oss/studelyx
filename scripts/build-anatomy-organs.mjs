import {readFile,writeFile} from 'node:fs/promises'
import {buildAnatomyPack} from './anatomy-pack-builder.mjs'
const tsv=async file=>(await readFile('tests/artifacts/anatomy-metadata/'+file,'utf8')).trim().split(/\r?\n/).slice(1).map(row=>row.split('\t'))
const [names,elements,isaNames,isaElements]=await Promise.all(['partof_parts_list_e.txt','partof_element_parts.txt','isa_parts_list_e.txt','isa_element_parts.txt'].map(tsv))
// Whole organs only: parent/child meshes must never be combined twice.
const organs=[
 ['FMA7088','Серце','Сердце','circulatory','heart'],
 ['FMA7309','Права легеня · бронхи та судини','Правое лёгкое · бронхи и сосуды','respiratory','lung'],['FMA7310','Ліва легеня · бронхи та судини','Левое лёгкое · бронхи и сосуды','respiratory','lung'],
 ['FMA7394','Трахея','Трахея','respiratory','trachea'],
 ['FMA7131','Стравохід','Пищевод','digestive','esophagus'],['FMA7148','Шлунок','Желудок','digestive','stomach'],
 ['FMA7197','Печінка','Печень','digestive','liver'],['FMA7198','Підшлункова залоза','Поджелудочная железа','digestive','pancreas'],
 ['FMA7202','Жовчний міхур','Жёлчный пузырь','digestive','gallbladder'],
 ['FMA7200','Тонка кишка','Тонкая кишка','digestive','small-intestine'],['FMA7201','Товста кишка','Толстая кишка','digestive','large-intestine'],
 ['FMA11338','Клубово-сліпокишкове з’єднання','Подвздошно-слепокишечное соединение','digestive','ileocecal'],
 ['FMA7204','Права нирка','Правая почка','urinary','kidney'],['FMA7205','Ліва нирка','Левая почка','urinary','kidney'],
 ['FMA15900','Сечовий міхур','Мочевой пузырь','urinary','bladder'],
 ['FMA15629','Права надниркова залоза','Правый надпочечник','endocrine','adrenal'],['FMA15630','Ліва надниркова залоза','Левый надпочечник','endocrine','adrenal'],
 ['FMA7196','Селезінка','Селезёнка','lymphatic','spleen'],
 ['FMA9600','Передміхурова залоза','Предстательная железа','reproductive','prostate','male'],
 ['FMA7211','Праве яєчко','Правое яичко','reproductive','testis','male'],['FMA7212','Ліве яєчко','Левое яичко','reproductive','testis','male'],
]
const nervous=[
 ['FMA61819','Ліва півкуля великого мозку','Левое полушарие большого мозга','brain','cerebrum'],
 ['FMA67292','Права півкуля великого мозку','Правое полушарие большого мозга','brain','cerebrum'],
 ['FMA62001','Проміжний мозок','Промежуточный мозг','brain','diencephalon'],
 ['FMA61993','Середній мозок','Средний мозг','brainstem','midbrain'],
 ['FMA67943','Міст','Мост','brainstem','pons'],['FMA62004','Довгастий мозок','Продолговатый мозг','brainstem','medulla'],
 ['FMA67944','Мозочок','Мозжечок','brain','cerebellum'],['FMA7647','Спинний мозок · верхній фрагмент','Спинной мозг · верхний фрагмент','cord','spinal-cord'],
 ['FMA50875','Правий зоровий нерв','Правый зрительный нерв','cranial','optic'],['FMA50878','Лівий зоровий нерв','Левый зрительный нерв','cranial','optic'],
 ['FMA50881','Правий блоковий нерв','Правый блоковый нерв','cranial','trochlear'],['FMA50882','Лівий блоковий нерв','Левый блоковый нерв','cranial','trochlear'],
]
const makeParts=rows=>rows.map(([id,uk,ru,region,kind,variant='general'])=>{
 const name=names.find(row=>row[0]===id)??isaNames.find(row=>row[0]===id)
 if(!name)throw Error('Missing source name '+id)
 let selected=elements.filter(row=>row[0]===id);if(!selected.length)selected=isaElements.filter(row=>row[0]===id)
 if(!selected.length)throw Error('Missing elements '+id)
 // The source assigns the ileocecal junction to both intestines. Render it
 // once as its own labelled structure, rather than silently deleting anatomy.
 const selectedElements=selected.map(row=>row[2]).filter(element=>!['FMA7200','FMA7201'].includes(id)||element!=='FJ2599')
 return {id,sourceName:name[2],label:{uk,ru,en:name[2]+(id==='FMA7647'?' · upper fragment':kind==='lung'?' · bronchi and vessels':'')},region,kind,variant,side:name[2].startsWith('right ')?'right':name[2].startsWith('left ')?'left':null,elements:[...new Set(selectedElements)]}
})
for(const [key,rows] of [['organs',organs],['nervous',nervous]]){
 const output='public/content/anatomy-'+key+'-v1'
 console.log(key,await buildAnatomyPack({parts:makeParts(rows),source:'tests/artifacts/anatomy-source/bodyparts3d-4.0-partof-99.zip',additionalSources:[{path:'tests/artifacts/anatomy-source/bodyparts3d-4.0-isa-99.zip',url:'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip'}],output,modulePath:'src/data/anatomy'+(key==='organs'?'Organs':'Nervous')+'.generated.ts',exportName:key==='organs'?'anatomyOrgans':'anatomyNervous',id:'bodyparts3d-'+key,asset:key+'.glb',generator:'scripts/build-anatomy-organs.mjs',sourceUrl:'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_BP3D_4.0_obj_99.zip',sourceVersion:'BodyParts3D 4.0 / PART-OF with ISA supplements / obj_99',color:key==='organs'?[.65,.32,.26]:[.87,.67,.30]}))
 await writeFile(output+'/NOTICE.txt','BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International\nhttps://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html\nhttps://creativecommons.org/licenses/by/4.0/\nStudelyx: selected and grouped anatomical elements; OBJ converted to indexed GLB, metres/y-up. Source geometry retained. Educational, reduced-resolution model, not for diagnosis. This is a selected atlas, not every organ or nerve. See manifest.json for source hashes and exact elements.\n')
}
