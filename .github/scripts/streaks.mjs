// GitHub's calendar ends today. Keep yesterday's streak until today is over.
export function summarizeCalendar(days) {
  let contributions = 0
  let current = { length: 0 }
  let longest = current
  let previous
  for (const { date, contributionCount } of days) {
    const time = Date.parse(date)
    if (previous !== undefined && time - previous !== 86400000) {
      throw new Error(`Missing or duplicate contribution date near ${date}`)
    }
    previous = time
    contributions += contributionCount
    if (contributionCount > 0) {
      current = { length: current.length + 1, start: current.start ?? date, end: date }
      if (current.length > longest.length) longest = current
    } else if (date !== days.at(-1).date) {
      current = { length: 0 }
    }
  }
  return { contributions, current, longest }
}
