import type {CalendarSeason} from './seasons'
export type SeasonParticle={x:number;y:number;vx:number;vy:number;angle:number;spin:number;size:number;shade:number}
export function makeSeasonParticle(width:number,height:number,random=Math.random):SeasonParticle {
 return{x:random()*width,y:random()*height,vx:(random()-.5)*18,vy:20+random()*28,angle:random()*Math.PI*2,spin:(random()-.5)*1.5,size:7+random()*7,shade:Math.floor(random()*3)}
}
export function repelSeasonParticle(p:SeasonParticle,x:number,y:number,dx:number,dy:number) {
 const distance=Math.hypot(p.x-x,p.y-y)
 if(distance>95)return false
 const force=(1-distance/95)*130,angle=Math.atan2(p.y-y,p.x-x)
 p.vx=Math.max(-240,Math.min(240,p.vx+Math.cos(angle)*force+dx*.7))
 p.vy=Math.max(-180,Math.min(200,p.vy+Math.sin(angle)*force+dy*.6))
 p.spin+=Math.max(-2,Math.min(2,dx*.02));return true
}
export function advanceSeasonParticle(p:SeasonParticle,dt:number,width:number,height:number,season:CalendarSeason|'rain'|'thunder'|'fog'|'stars') {
 dt=Math.max(0,Math.min(.05,dt));const fall=season==='stars'?0:season==='rain'||season==='thunder'?240:season==='fog'?4:season==='summer'?12:32
 p.vx*=Math.exp(-dt*1.3);p.vy+=(fall-p.vy)*dt*.7
 p.x+=(p.vx+Math.sin(p.angle)*8)*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt
 if(p.y>height+25){p.y=-25;p.x=Math.random()*width}
 if(p.x<-30)p.x=width+20;if(p.x>width+30)p.x=-20
 if(p.y<-100)p.vy=Math.abs(p.vy)
}
