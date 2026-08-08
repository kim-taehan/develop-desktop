import type { DevBridge } from '../shared/ipc/types'

declare global {
  interface Window {
    dev: DevBridge
  }
}
