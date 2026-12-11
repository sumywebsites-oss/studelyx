import {createRoot} from 'react-dom/client'
import {ExternalStudyViewer} from '../../src/components/ExternalStudyViewer'
export function mount(){
 const host=document.createElement('div');host.id='external-view-test';(document.querySelector('.focus-task-card')??document.body).append(host)
 createRoot(host).render(<ExternalStudyViewer url="https://source.example.test/book" title="Test source" language="uk"/>)
}
