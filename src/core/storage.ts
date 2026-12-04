import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v1'

function normalize(data: Partial<State>): State | undefined {
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
  if (!['operator', 'reviewer', 'reader'].includes(data.role as string)) return
  const links = Array.isArray(data.links) ? data.links : []
  const handoffs = data.handoffs.map(handoff => ({
    ...handoff,
    chapters: Array.isArray(handoff.chapters) ? handoff.chapters : [],
    issued: handoff.issued ?? {},
    destinations: handoff.destinations ?? {},
    withdrawn: Boolean(handoff.withdrawn),
  }))
  return { items: data.items, runs: data.runs, handoffs, links, role: data.role as State['role'] }
}

export function readState(): State | undefined {
  try {
    return normalize(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
