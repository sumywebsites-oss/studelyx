// Process-local flags for the manual account/community test; release env stays unchanged.
process.env.VITE_DISCORD_AUTH_ENABLED = 'true'
process.env.VITE_DISCORD_AUTH_URL = 'https://studelyx-discord-login.studelyx-discord-login.workers.dev/'
process.env.VITE_SOCIAL_API_URL = 'https://studelyx-community.studelyx-discord-login.workers.dev/'
const { createServer } = await import('vite')
const server = await createServer({ mode: 'windows', server: { host: '127.0.0.1', port: 5187, strictPort: true } })
await server.listen()
console.log('Studelyx local Discord/community test. Release provider flags are unchanged.')
server.printUrls()
