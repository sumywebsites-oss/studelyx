import {readFileSync,writeFileSync} from 'node:fs'
import {CHANGELOG_RELEASES as releases,upcoming} from '../src/services/releaseHistory.ts'
const file=new URL('../CHANGELOG.md', import.meta.url)
const previous=readFileSync(file,'utf8').replaceAll('\r\n','\n')
const marker='## [1.0.3]'
if(!previous.includes(marker))throw Error('Missing archived releases')
const archive=previous.slice(previous.indexOf(marker))
const list=lines=>lines.map(line=>'- '+line).join('\n')
const parts=['# Studelyx · История изменений','## 1.0.5 · Выпуски и подготовка к RC4',
 'Последняя опубликованная сборка Windows — **'+releases[0].version+'**. Стабильная 1.0.5 ещё не выпущена.',
 '### В подготовке к RC4',list(upcoming.ru)]
for (const release of releases) {
 if (release.id==='v103') break
 const note=release.content.ru
 parts.push('## ['+release.version+'] — '+release.date,'### '+note.title,list(note.changes))
 if(release.fixes?.ru.length) parts.push('### Исправления',list(release.fixes.ru))
}
const text=[...parts,archive].join('\n\n')
if(process.argv.includes('--check')){if(text!==previous)throw Error('Run node scripts/sync-changelog.mjs')}else writeFileSync(file,text)
