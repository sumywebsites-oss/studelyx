const key=(userId:string)=>'studelyx-settings-return:'+userId
export function safeSettingsReturn(value:string|null) {
 return value&&/^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)?(?:\?[^\r\n\\]*)?$/.test(value)&&!value.startsWith('/settings')&&!value.startsWith('/onboarding')?value:'/'
}
export function rememberSettingsReturn(userId:string,path:string) {if(path.startsWith('/settings'))return;try{sessionStorage.setItem(key(userId),safeSettingsReturn(path))}catch{/* Memory may be unavailable in a restricted browser. */}}
export function settingsReturnPath(userId:string) {try{return safeSettingsReturn(sessionStorage.getItem(key(userId)))}catch{return '/'}}
