import { useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import './FormSections.css'

/** Keep every field mounted so navigating sections never loses a draft. */
export function useFormSections() {
  const [section, setSection] = useState(0)
  const revealInvalid = (event: FormEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement
    const group = target.closest<HTMLElement>('[data-form-section]')
    if (group) flushSync(() => setSection(Number(group.dataset.formSection)))
  }
  return { section, setSection, revealInvalid }
}
export function FormSections({ labels, value, onChange, disabled }: { labels: string[]; value: number; onChange: (value: number) => void; disabled?: boolean }) {
  return <nav className="form-sections" aria-label="Sections">{labels.map((label,index) => <button type="button" key={label} disabled={disabled} aria-current={value === index ? 'step' : undefined} onClick={() => onChange(index)}><span>{index+1}</span>{label}</button>)}</nav>
}
export function FormStepActions({section,count,onChange,disabled,ru}:{section:number;count:number;onChange:(n:number)=>void;disabled?:boolean;ru:boolean}) {
  return <><button type="button" className="secondary-button" disabled={disabled||section===0} onClick={()=>onChange(section-1)}>{ru?'Назад':'Назад'}</button>{section<count-1&&<button type="button" className="primary-button" disabled={disabled} onClick={event=>{const form=event.currentTarget.form;const invalid=form?.querySelector<HTMLInputElement>(`[data-form-section="${section}"] :invalid`);if(invalid){invalid.reportValidity();return}onChange(section+1)}}>{ru?'Далее':'Далі'} →</button>}</>
}
