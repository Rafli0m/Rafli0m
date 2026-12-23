import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

// Read only public, original repositories. Paginate so totals don't stop at 100.
const query = `
  query($after: String) {
    user(login: "Rafli0m") {
      followers { totalCount }
      repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        nodes { stargazerCount forkCount }
        pageInfo { endCursor hasNextPage }
      }
      contributionsCollection {
        contributionCalendar { weeks { contributionDays { date contributionCount } } }
      }
    }
  }`

let after, user
let stars = 0, forks = 0
do {
  const args = ['api', 'graphql', '-f', `query=${query}`]
  if (after) args.push('-f', `after=${after}`)
  const response = JSON.parse(execFileSync('gh', args, { encoding: 'utf8' }))
  if (response.errors) throw new Error(response.errors[0].message)
  user = response.data.user
  for (const repo of user.repositories.nodes) {
    stars += repo.stargazerCount
    forks += repo.forkCount
  }
  const { hasNextPage, endCursor } = user.repositories.pageInfo
  after = hasNextPage && endCursor
} while (after)

const badges = [
  ['STARS', stars, '<path d="m10 1 2.8 5.8 6.5.9-4.7 4.6 1.1 6.4-5.7-3-5.7 3 1.1-6.4L.7 7.7l6.5-.9Z"/>'],
  ['FORKS', forks, '<circle cx="4" cy="4" r="2.5"/><circle cx="16" cy="4" r="2.5"/><circle cx="10" cy="16" r="2.5"/><path d="M4 7v2l6 2 6-2V7m-6 4v2"/>'],
  ['FOLLOWERS', user.followers.totalCount, '<circle cx="7" cy="6" r="4"/><path d="M1 18v-2a6 5 0 0 1 12 0v2M14 3a4 4 0 0 1 0 7m1 2q4 1 4 6"/>'],
]
const counters = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 464 36" font-family="Arial, sans-serif" font-weight="bold" font-size="13" fill="white">
  <title>${badges.map(([label, n]) => `${label} ${n}`).join(' · ')}</title>
${badges.map(([label, count, icon], i) => {
    const w = i === 2 ? 135 : 90
    return `  <g transform="translate(${i * 139} 1)">
    <path fill="#09090b" stroke="#52525b" d="M8 0H${w+46}l-8 34H0Z"/>
    <path fill="#e41013" d="M8 0H${w+8}l-8 34H0Z"/>
    <g transform="translate(14 8) scale(.88)" stroke="white" stroke-width="2" fill="none">${icon}</g>
    <text x="38" y="22" textLength="${w-48}" lengthAdjust="spacingAndGlyphs">${label}</text>
    <text x="${w+23}" y="22" text-anchor="middle" font-size="${count > 999 ? 10 : 13}">${count}</text>
  </g>`
  }).join('\n')}
</svg>\n`

const days = user.contributionsCollection.contributionCalendar.weeks
  .flatMap(week => week.contributionDays).slice(-30)
if (days.length !== 30) throw new Error('Incomplete GitHub calendar')
const total = days.reduce((sum, day) => sum + day.contributionCount, 0)
const peak = Math.max(...days.map(day => day.contributionCount))
const step = Math.max(1, Math.ceil(peak / 4))
const x = i => Math.round(50 + 682 * i / (days.length - 1))
const y = n => Math.round(198 - 32 * n / step)
const points = days.map((d, i) => `${x(i)},${y(d.contributionCount)}`).join(' ')
const label = date => new Date(date).toLocaleDateString('id-ID', {
  day: 'numeric', month: 'short', timeZone: 'UTC',
})
const chart = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 780 244" font-family="Arial, sans-serif" font-size="16" fill="#c7c9d0">
  <title>${total} kontribusi dari ${label(days[0].date)} hingga ${label(days.at(-1).date)}</title>
  <style>
    @media (max-width: 520px) {
      text { font-size: 22px }
      .total { font-size: 29px }
    }
  </style>
  <defs>
    <linearGradient id="shade" x2="0" y2="1">
      <stop stop-color="#ff2116" stop-opacity=".62"/>
      <stop offset="1" stop-color="#ff2116" stop-opacity=".04"/>
    </linearGradient>
  </defs>
  <path fill="#0d1016" d="M0 0h780v244H0z"/>
  <path fill="#fa1b15" d="M0 0h5v244H0zM757 0h7l-17 33h-7zM768 0h12v33h-29z"/>
  <text class="total" x="28" y="38" font-size="23" font-weight="900" font-style="italic" fill="white">${total} KONTRIBUSI</text>
  <text x="729" y="37" font-weight="bold" letter-spacing="2" text-anchor="end">30 HARI TERAKHIR</text>
${[0,1,2,3,4].map(i => `  <path stroke="#373941" stroke-dasharray="4 4" d="M50 ${y(i*step)}h682"/>
  <text x="36" y="${y(i*step)+5}" text-anchor="end">${i*step}</text>`).join('\n')}
${[0,6,12,18,24,29].map(i => `  <text x="${x(i)}" y="226" text-anchor="middle">${label(days[i].date)}</text>`).join('\n')}
  <polygon points="50,198 ${points} 732,198" fill="url(#shade)"/>
  <polyline points="${points}" fill="none" stroke="#ff322a" stroke-width="3" stroke-linejoin="round"/>
${days.map((day, i) => `  <circle cx="${x(i)}" cy="${y(day.contributionCount)}" r="3" fill="white" stroke="#f32319"/>`).join('\n')}
</svg>\n`

writeFileSync('assets/stats.svg', counters)
writeFileSync('assets/contributions.svg', chart)
