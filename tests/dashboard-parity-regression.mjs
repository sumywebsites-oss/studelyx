// One owned Vite server; each browser test creates and disposes its own profile.
const failures = []
for (const file of (process.env.STUDY_PARITY_TESTS?.split(',') ?? ['dashboard-editor-parity-browser.mjs','dashboard-editor.mjs','dashboard-completion-browser.mjs','dashboard-detail-browser.mjs'])) {
  console.log('RUN',file)
  try { await import('./'+file) }
  catch (error) { failures.push(file); console.error('FAIL', file, error) }
}
if (failures.length) { console.error('Failed browser checks:', failures.join(', ')); process.exitCode = 1 }
