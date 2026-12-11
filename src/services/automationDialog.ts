/** Hidden settings panels can keep dialog markup mounted. Only a displayed
 * dialog should prevent the warning or take-off; keep real modal work safe. */
export function hasVisibleAutomationDialog() {
 return Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], dialog[open]')).some(element=>{
  if(!element.getClientRects().length)return false
  const visibility=getComputedStyle(element).visibility
  return visibility!=='hidden'&&visibility!=='collapse'
 })
}
