/**
 * Today as `YYYY-MM-DD`, computed once on the server render and carried to the client, so both agree on the day.
 * shortcut: stays fixed for the tab's lifetime, a page left open past midnight shows yesterday's statuses until reload.
 */
export const useToday = () => useState('uf-today', () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})
