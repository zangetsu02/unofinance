// A session that expires or is revoked shows up as a 401 from the API: send the user to sign in.
export default defineNuxtPlugin(() => {
  globalThis.$fetch = $fetch.create({
    async onResponseError({ request, response }) {
      if (response.status !== 401 || String(request).includes('/api/auth/')) return
      const route = useRouter().currentRoute.value
      if (route.path === '/sign-in') return
      useAuth().user.value = null
      await navigateTo({ path: '/sign-in', query: { redirect: route.fullPath } })
    }
  }) as typeof $fetch
})
