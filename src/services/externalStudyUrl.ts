/** External-only HTTPS sandbox. Never embed the app, local services or credential URLs. */
export function externalStudyUrl(value:string,appOrigin?:string){
 try{const url=new URL(value),host=url.hostname.toLowerCase();if(url.protocol!=='https:'||url.username||url.password||url.origin===appOrigin||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal')||!host.includes('.')||/^\d+\.\d+\.\d+\.\d+$/.test(host)||host.includes(':'))return undefined;return url.href}catch{return undefined}
}
