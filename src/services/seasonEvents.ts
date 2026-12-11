import type {Language} from '../types/index.ts'
export type SeasonEvent={id:string;date:Date;days:number;label:string}
// Decorative calendar only: never mark lessons cancelled or infer a country from UI language.
function easter(year:number,orthodox:boolean){
 if(orthodox){const a=year%4,b=year%7,c=year%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,month=Math.floor((d+e+114)/31),day=(d+e+114)%31+1;return new Date(year,month-1,day+Math.floor(year/100)-Math.floor(year/400)-2,12)}
 const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=(h+l-7*m+114)%31+1
 return new Date(year,month-1,day,12)
}
export function seasonEvents(now:Date,language:Language):SeasonEvent[]{
 const ru=language==='ru',uk=language==='uk',today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())
 return [now.getFullYear(),now.getFullYear()+1].flatMap(year=>[
  {id:'new-year',date:new Date(year,0,1,12),label:ru?'Новый год':uk?'Новий рік':'New Year'},
  {id:'halloween',date:new Date(year,9,31,12),label:ru?'Хэллоуин':uk?'Гелловін':'Halloween'},
  {id:'easter-western',date:easter(year,false),label:ru?'Пасха · западная традиция':uk?'Великдень · західна традиція':'Easter · Western tradition'},
  {id:'easter-eastern',date:easter(year,true),label:ru?'Пасха · восточная традиция':uk?'Великдень · східна традиція':'Easter · Eastern tradition'},
 ]).map(event=>({...event,days:Math.round((Date.UTC(event.date.getFullYear(),event.date.getMonth(),event.date.getDate())-today)/86400000)})).filter(e=>e.days>=0).sort((a,b)=>a.days-b.days)
}
