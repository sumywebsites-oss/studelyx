import { createDiscordFlow } from '../../../functions/discord-flow.js'
import { createFirebaseAuth } from './firebase-auth.js'
import { createHttpHandler, configuration, unavailable } from './http.js'
import { createLoginStore } from './storage.js'

export class DiscordLogin {
  constructor(state, env) {
    this.store = createLoginStore(state.storage)
    this.env = env
  }
  async fetch(request) {
    try {
      if (this.env.AUTH_ENABLED !== 'true') return unavailable()
      if (!this.handler) {
        const config = configuration(this.env)
        const auth = createFirebaseAuth(this.env)
        const flow = createDiscordFlow({ config: config.flow, store: this.store, auth })
        this.handler = createHttpHandler({ env: this.env, flow, store: this.store })
      }
      return await this.handler(request)
    } catch { return unavailable() }
  }
  async alarm() { await this.store.cleanup() }
}

export default {
  async fetch(request, env) {
    try {
      // An initial deployment is intentionally closed until the owner configures and tests it.
      if (env.AUTH_ENABLED !== 'true') return unavailable()
      configuration(env)
      return await env.LOGIN.get(env.LOGIN.idFromName('discord-login-v1')).fetch(request)
    } catch { return unavailable() }
  },
}
