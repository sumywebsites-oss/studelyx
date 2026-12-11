import {test} from 'node:test'
import assert from 'node:assert/strict'
import {externalStudyUrl} from '../src/services/externalStudyUrl.ts'
test('external study frame allows only external HTTPS without credentials or local addresses',()=>{
 assert.equal(externalStudyUrl('https://gdzonline.net/book'),'https://gdzonline.net/book')
 for(const url of ['javascript:alert(1)','data:text/html,test','file:///private','http://example.org','https://127.0.0.1','https://127.1','https://[::1]','https://localhost','https://dev.local','https://a.internal','https://user:secret@example.org'])assert.equal(externalStudyUrl(url),undefined,url)
 assert.equal(externalStudyUrl('https://study.example.org/path','https://study.example.org'),undefined)
})
