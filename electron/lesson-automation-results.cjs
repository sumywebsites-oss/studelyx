const fs = require('node:fs');
const path = require('node:path');
const stages = new Set(['opening', 'waiting-prejoin', 'configuring', 'joining', 'joined', 'lobby', 'leave-warning', 'leaving', 'left', 'attention', 'cancelled']);
const pendingStages = new Set(['opening', 'waiting-prejoin', 'configuring', 'joining', 'leave-warning', 'leaving']);
const ttl = 14 * 86400000;
const validUser = value => typeof value === 'string' && value.length > 0 && value.length <= 200 && !['__proto__', 'constructor', 'prototype'].includes(value);

// Diagnostic-only, device-local data. Never restores permission, ownership,
// timers or a meeting URL. Keep one bounded result per profile for 14 days.
function createAutomationResults(directory, {now = Date.now, io = fs} = {}) {
 const file = path.join(directory, 'lesson-automation-results.json');
 let entries = new Map();
 const recent = entry => Number.isFinite(entry.at) && entry.at <= now() && entry.at > now() - ttl;
 const safeReason = reason => typeof reason === 'string' && /^[a-z][a-z-]{0,60}$/.test(reason) ? reason : undefined;
 try {
  if (io.statSync(file).size <= 65536) {
   const data = JSON.parse(io.readFileSync(file, 'utf8'));
   if (data.version === 1 && Array.isArray(data.results)) {
    for (const value of data.results) {
     if (!value || !validUser(value.userId) || !stages.has(value.stage) || !recent(value)) continue;
     const interrupted = value.pending === true;
     entries.set(value.userId, {userId: value.userId, stage: interrupted ? 'attention' : value.stage,
      ...(interrupted ? {reason: 'previous-run-interrupted'} : safeReason(value.reason) ? {reason: safeReason(value.reason)} : {}),
      at: value.at, pending: false, saved: true, previousRun: true});
    }
   }
  }
 } catch { /* Missing or malformed diagnostics never affect automation. */ }
 const trim = () => { entries = new Map([...entries].filter(([, value]) => recent(value)).sort((a, b) => b[1].at - a[1].at).slice(0, 20)); };
 trim();
 const get = userId => {
  if (!validUser(userId)) return undefined;
  const entry = entries.get(userId);
  if (!entry || !recent(entry)) return undefined;
  const {stage, reason, at, saved, previousRun} = entry;
  return {stage, ...(reason ? {reason} : {}), at, saved, ...(previousRun ? {previousRun: true} : {})};
 };
 const record = (userId, state) => {
  if (!validUser(userId)) return;
  const stage = stages.has(state.stage) ? state.stage : 'attention', reason = safeReason(state.reason);
  const pending = pendingStages.has(stage) || ['joined', 'lobby'].includes(stage) && Number.isFinite(state.leaveAt);
  entries.set(userId, {userId, stage, ...(reason ? {reason} : {}), at: now(), pending, saved: false});
  trim();
  try {
   const results = [...entries.values()].map(({userId, stage, reason, at, pending}) => ({userId, stage, ...(reason ? {reason} : {}), at, pending}));
   io.writeFileSync(file + '.tmp', JSON.stringify({version: 1, results}), 'utf8');
   io.renameSync(file + '.tmp', file);
   for (const entry of entries.values()) entry.saved = true;
  } catch { /* The UI distinguishes an in-memory result from a saved one. */ }
  return get(userId);
 };
 return {get, record};
}
module.exports = {createAutomationResults};
