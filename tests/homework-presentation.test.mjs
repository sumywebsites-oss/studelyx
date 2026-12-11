import {test} from 'node:test'
import assert from 'node:assert/strict'
import {HOMEWORK_VIEWS,homeworkView,homeworkViewLabel,isHomeworkView} from '../src/services/homeworkPresentation.ts'

test('homework views are allowlisted and old or malformed preferences remain a list',()=>{
 for(const value of HOMEWORK_VIEWS){assert.ok(isHomeworkView(value));assert.equal(homeworkView(value),value)}
 for(const value of [undefined,null,'','grid','unknown',{},['cards'],1,'<script>']){assert.equal(isHomeworkView(value),false);assert.equal(homeworkView(value),'list')}
})
test('each presentation has a distinct localized label',()=>{
 for(const lang of ['uk','ru'])assert.equal(new Set(HOMEWORK_VIEWS.map(v=>homeworkViewLabel(v,lang))).size,4)
 assert.equal(homeworkViewLabel('expanded','ru'),'Расширенные карточки')
 assert.equal(homeworkViewLabel('cards','uk'),'Картки / сітка')
})
