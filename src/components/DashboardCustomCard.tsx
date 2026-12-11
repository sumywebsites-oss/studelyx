import type {DashboardCustomWidget,DashboardWidgetSize,Language} from '../types'
import {ExternalLink,StickyNote} from 'lucide-react'
import {safeWidgetUrl} from '../services/dashboardCustomWidgets'
export function DashboardCustomCard({widget,detail,language}:{widget:DashboardCustomWidget;detail?:DashboardWidgetSize;language:Language}){
 const url=safeWidgetUrl(widget.url)
 return <section className="card dashboard-custom-card" data-detail={detail}><h2><StickyNote size={18}/>{widget.title|| (language==='ru'?'Моя карточка':'Моя картка')}</h2><p>{widget.text}</p>{url&&<a href={url} target="_blank" rel="noopener noreferrer">{language==='ru'?'Открыть ссылку':'Відкрити посилання'}<ExternalLink size={16}/></a>}</section>
}
