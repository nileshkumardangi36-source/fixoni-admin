import { createContext, useContext } from 'react'

export type Account = { id: string; email: string; main: boolean; active: boolean; permissions: string[] }
type Session = { account: Account; can: (key: string) => boolean; logout: () => void }
export const SessionContext = createContext<Session | null>(null)

export function useAdmin() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('Missing admin session')
  return session
}
