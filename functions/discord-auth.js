import { getAuth } from 'firebase-admin/auth'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { defineSecret, defineString } from 'firebase-functions/params'
import { onRequest } from 'firebase-functions/v2/https'
import { createDiscordFlow, LoginError, proofHash } from './discord-flow.js'

const secret = defineSecret('DISCORD_CLIENT_SECRET')
const clientId = defineString('DISCORD_CLIENT_ID', { default: '' })
const callback = defineString('DISCORD_REDIRECT_URI', { default: '' })
const origins = defineString('DISCORD_ALLOWED_ORIGINS', { default: '' })

export const discordAuth = onRequest({ region: 'europe-central2', secrets: [secret], maxInstances: 4, timeoutSeconds: 60 }, async (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'" })
  const action = req.query.action
  const isCallback = action === 'callback' && req.method === 'GET'
  if (!isCallback) {
    const origin = req.get('Origin')
    const allowed = origins.value().split(',').map(value => value.trim()).filter(Boolean)
    if (!origin || !allowed.includes(origin)) { res.status(403).json({ error: 'origin-not-allowed' }); return }
    res.set({ 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' })
    if (req.method === 'OPTIONS') { res.status(204).send(''); return }
    if (req.method !== 'POST' || !['start', 'exchange'].includes(String(action)) || !req.is('application/json')) { res.status(400).json({ error: 'invalid-request' }); return }
  }
  try {
    const db = getFirestore()
    if (action === 'start') {
      const key = proofHash(req.ip || 'unknown'), reference = db.collection('oauthRateLimits').doc(key)
      await db.runTransaction(async tx => {
        const previous = (await tx.get(reference)).data(), window = Math.floor(Date.now() / 600_000)
        const count = previous?.window === window ? previous.count + 1 : 1
        if (count > 10) throw new LoginError('too-many-attempts', 429)
        tx.set(reference, { window, count, expireAt: Timestamp.fromMillis(Date.now() + 3600_000) })
      })
    }
    const store = {
      create: (id, data) => db.collection('discordLoginSessions').doc(id).create({ ...data, expireAt: Timestamp.fromMillis(data.expiresAt) }),
      change: (id, transform) => db.runTransaction(async tx => {
        const ref = db.collection('discordLoginSessions').doc(id), existing = (await tx.get(ref)).data()
        const next = transform(existing)
        if (next !== existing) tx.set(ref, next)
        return next
      }),
    }
    const flow = createDiscordFlow({ config: { clientId: clientId.value(), clientSecret: secret.value(), redirectUri: callback.value() }, store, auth: getAuth() })
    if (isCallback) {
      await flow.callback(req.query.state, req.query.code, !!req.query.error)
      res.type('html').send('<!doctype html><meta charset="utf-8"><title>Studelyx</title><h1>Studelyx</h1><p>Поверніться до застосунку. Це вікно можна закрити.</p>')
    } else {
      const result = action === 'start' ? await flow.start(req.body?.challenge) : await flow.exchange(req.body?.state, req.body?.verifier)
      res.status(result.pending ? 202 : 200).json(result)
    }
  } catch (error) {
    // Never return/log provider responses, secrets, codes, access tokens or Firebase tokens.
    const status = error instanceof LoginError ? error.status : 503
    if (isCallback) res.status(status).type('html').send('<!doctype html><meta charset="utf-8"><title>Studelyx</title><h1>Studelyx</h1><p>Вхід не завершено. Закрийте це вікно та повторіть спробу в застосунку.</p>')
    else res.status(status).json({ error: error instanceof LoginError ? error.message : 'login-unavailable' })
  }
})
