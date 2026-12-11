import {test} from 'node:test'
import assert from 'node:assert/strict'
import {printedLabel,resolvePrintedPage,validatePdfNavigation} from '../src/services/pdfNavigationModel.ts'
test('front matter has no printed number; printed 8 correctly resolves to PDF 14',()=>{
 const anchor={pdfPage:14,printedPage:8}
 assert.equal(printedLabel(1,anchor,null),null);assert.equal(printedLabel(6,anchor,null),null)
 assert.equal(printedLabel(7,anchor,null),'1');assert.equal(printedLabel(14,anchor,null),'8')
 assert.equal(resolvePrintedPage('8',20,anchor,null),14)
 for(const input of ['0','-1','Infinity','1.5','999999',''])assert.equal(resolvePrintedPage(input,20,anchor,null),undefined)
})
test('PDF labels support Roman front matter and reject ambiguous destinations',()=>{
 assert.equal(resolvePrintedPage('II',5,undefined,['i','ii','1','2','3']),2)
 assert.equal(resolvePrintedPage('1',5,undefined,['1','1','2','3','4']),undefined)
 assert.equal(printedLabel(1,undefined,['i','ii']),'i')
})
test('numbering and manual chapters validate bounds without touching physical pages',()=>{
 assert.deepEqual(validatePdfNavigation({anchor:{pdfPage:7,printedPage:1},chapters:[{id:'a',title:'  § 1  ',page:8}]},20).chapters,[{id:'a',title:'§ 1',page:8}])
 assert.throws(()=>validatePdfNavigation({anchor:{pdfPage:21,printedPage:1},chapters:[]},20))
 assert.throws(()=>validatePdfNavigation({chapters:[{id:'a',title:' ',page:2}]},20))
 assert.throws(()=>validatePdfNavigation({chapters:[{id:'a',title:'One',page:0}]},20))
})
