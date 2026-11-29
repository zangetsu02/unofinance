import { createAuthClient } from 'better-auth/vue'

type Me = { id: string, email: string, name: string }

let client: ReturnType<typeof createAuthClient> | undefined
// Browser-only: sign-in and sign-out run from user actions, so the client infers the origin.
const authClient = () => (client ??= createAuthClient())

export function useAuth() {
  // undefined = not checked yet, null = signed out.
  const user = useState<Me | null | undefined>('auth-user', () => undefined)
  const requestFetch = useRequestFetch()

  async function fetchUser() {
    try {
      user.value = await requestFetch<Me>('/api/me')
    } catch (e) {
      // Only 401 means signed out; anything else is a real failure for the error page.
      if ((e as { statusCode?: number }).statusCode !== 401) throw e
      user.value = null
    }
  }

  async function signIn(email: string, password: string) {
    const { error } = await authClient().signIn.email({ email, password })
    if (error) throw error
    await fetchUser()
  }

  async function signOut() {
    await authClient().signOut()
    user.value = null
    clearNuxtData()
    await navigateTo('/sign-in')
  }

  return { user, fetchUser, signIn, signOut }
}
