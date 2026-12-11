import {readFile} from 'node:fs/promises'
import {buildAnatomyPack} from './anatomy-pack-builder.mjs'
const tsv=async name=>(await readFile('tests/artifacts/anatomy-metadata/'+name,'utf8')).trim().split(/\r?\n/).slice(1).map(row=>row.split('\t'))
const [names,elements]=await Promise.all([tsv('isa_parts_list_e.txt'),tsv('isa_element_parts.txt')])
const families={
 'deltoid':['Дельтоподібний м’яз','Дельтовидная мышца','arms'],
 'trapezius':['Трапецієподібний м’яз','Трапециевидная мышца','spine'],
 'biceps brachii':['Двоголовий м’яз плеча','Двуглавая мышца плеча','arms'],
 'triceps brachii':['Триголовий м’яз плеча','Трёхглавая мышца плеча','arms'],
 'brachialis':['Плечовий м’яз','Плечевая мышца','arms'],
 'coracobrachialis':['Дзьобо-плечовий м’яз','Клювовидно-плечевая мышца','arms'],
 'pectoralis major':['Великий грудний м’яз','Большая грудная мышца','chest'],
 'serratus anterior':['Передній зубчастий м’яз','Передняя зубчатая мышца','chest'],
 'gluteus maximus':['Великий сідничний м’яз','Большая ягодичная мышца','pelvis'],
 'gluteus medius':['Середній сідничний м’яз','Средняя ягодичная мышца','pelvis'],
 'rectus femoris':['Прямий м’яз стегна','Прямая мышца бедра','legs'],
 'gastrocnemius':['Литковий м’яз','Икроножная мышца','legs'],
 'soleus':['Камбалоподібний м’яз','Камбаловидная мышца','legs'],
 'tibialis anterior':['Передній великогомілковий м’яз','Передняя большеберцовая мышца','legs'],
}
const portions={
 'ascending part':['висхідна частина','восходящая часть'],'transverse part':['поперечна частина','поперечная часть'],'descending part':['низхідна частина','нисходящая часть'],
 'clavicular part':['ключична частина','ключичная часть'],'acromial part':['акроміальна частина','акромиальная часть'],'spinal part':['остьова частина','остистая часть'],
 'abdominal part':['черевна частина','брюшная часть'],'sternocostal part':['грудинно-реброва частина','грудино-рёберная часть'],
 'short head':['коротка головка','короткая головка'],'long head':['довга головка','длинная головка'],'medial head':['присередня головка','медиальная головка'],'lateral head':['бічна головка','латеральная головка'],
}
const parts=names.flatMap(([id,,name])=>{
 // Match the entire muscle name, not suffixes: coracobrachialis != brachialis.
 const m=name.match(/^(?:(.+) of )?(right|left) (.+)$/);if(!m||!families[m[3]])return []
 const [,portion,side,family]=m,[uk,ru,region]=families[family]
 if(portion&&!portions[portion])throw Error('Untranslated muscle portion '+name)
 return [{id,sourceName:name,label:{uk:uk+(portion?' · '+portions[portion][0]:'')+' · '+(side==='right'?'праворуч':'ліворуч'),ru:ru+(portion?' · '+portions[portion][1]:'')+' · '+(side==='right'?'справа':'слева'),en:name},region,kind:family,side,portion:portion??'whole',elements:elements.filter(row=>row[0]===id).map(row=>row[2])}]
})
if(parts.length!==48||new Set(parts.map(p=>p.kind)).size!==14)throw Error('Unexpected source selection')
console.log(await buildAnatomyPack({parts,source:'tests/artifacts/anatomy-source/bodyparts3d-4.0-isa-99.zip',output:'public/content/anatomy-muscles-v1',modulePath:'src/data/anatomyMuscles.generated.ts',exportName:'anatomyMuscles',id:'bodyparts3d-muscles',sourceVersion:'BodyParts3D 4.0 / ISA / obj_99',sourceUrl:'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip',color:[.65,.19,.16]}))
