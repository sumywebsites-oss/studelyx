/** Poll the resolved value in Node: this runtime's waitForFunction treats a Promise as truthy. */
export async function waitForData(page, predicate, arg, timeout = 20000) {
  const end=Date.now()+timeout
  do {
    if(await page.evaluate(predicate,arg))return
    await new Promise(resolve=>setTimeout(resolve,60))
  } while(Date.now()<end)
  throw new Error('Timed out waiting for committed browser data: '+predicate.toString())
}
