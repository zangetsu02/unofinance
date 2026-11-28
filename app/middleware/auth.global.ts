export default defineNuxtRouteMiddleware(async (to) => {
  const { user, fetchUser } = useAuth()
  if (user.value === undefined) await fetchUser()
  if (!user.value && to.path !== '/sign-in') return navigateTo({ path: '/sign-in', query: { redirect: to.fullPath } })
  if (user.value && to.path === '/sign-in') return navigateTo('/')
})
