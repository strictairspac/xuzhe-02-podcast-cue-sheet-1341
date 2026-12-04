import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { activeHandoff, carriedLinks, handoffOf, runChapters } from './links'
import { readState, writeState } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import type { ChapterLink, Destination, Item, Parameters, Role, State } from './types'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], links: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run = createSnapshot(items, parameters, scenario)
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string, destinations: Record<string, Destination> = {}) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      const existing = handoffOf(current, runId)
      // 同一版重试签发：沿用已有链接，不新增。已撤回的一版不能借此复活。
      if (existing?.withdrawn) return '这一版已经撤回，链接不会恢复；请重新演算后签发新版本。'
      if (existing) return ''
      const chapters = runChapters(run)
      if (chapters.length < 2) return '这一版至少需要开场和一个章节才能签发。'
      const previous = activeHandoff(current)
      const carried = previous ? carriedLinks(current) : []
      for (const link of carried) {
        const target = destinations[link.id]
        if (target !== undefined && target !== null && !chapters.some(chapter => chapter.id === target)) return '请为旧链接选择本版章节或标为失效。'
      }
      const issued: Record<string, string> = {}
      const links: ChapterLink[] = chapters.map(chapter => {
        const id = crypto.randomUUID()
        issued[chapter.id] = id
        return { id, label: chapter.label, at: chapter.at, issuedIn: runId }
      })
      const resolved: Record<string, Destination> = {}
      // 旧链接只按本次明确选择切换；没选去处的标为失效，不按章名或旧版去处推测。
      for (const link of carried) resolved[link.id] = destinations[link.id] ?? null
      for (const chapter of chapters) resolved[issued[chapter.id]] = chapter.id
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim(), chapters, issued, destinations: resolved, withdrawn: false }, ...current.handoffs]
      return commit({ ...current, handoffs, links: [...current.links, ...links] })
    },
    withdraw(runId: string) {
      if (current.role !== 'reviewer') return '请切换到复核员撤回。'
      const handoff = handoffOf(current, runId)
      if (!handoff) return '这一版尚未签发。'
      if (handoff.withdrawn) return '这一版已经撤回。'
      if (activeHandoff(current)?.runId !== runId) return '只能撤回当前生效的一版。'
      return commit({ ...current, handoffs: current.handoffs.map(row => row.runId === runId ? { ...row, withdrawn: true } : row) })
    },
  }
}

export const workspace = createWorkspace()
