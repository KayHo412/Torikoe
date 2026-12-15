import { useSyncExternalStore } from 'react'
import { apiModeStore } from '../api/client'

export default function useApiMode() {
  return useSyncExternalStore(apiModeStore.subscribe, apiModeStore.getSnapshot)
}
