import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'ua.study8.app',
  appName: 'StudyFlow',
  webDir: 'dist',
  backgroundColor: '#172134',
  loggingBehavior: 'debug',
  android: {
    allowMixedContent: true,
    backgroundColor: '#172134',
    captureInput: true,
    zoomEnabled: false,
  },
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
}

export default config
