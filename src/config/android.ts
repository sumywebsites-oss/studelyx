import { Capacitor } from '@capacitor/core'

export const androidApp = import.meta.env?.MODE === 'android' || import.meta.env?.MODE === 'play' || Capacitor.getPlatform() === 'android'
