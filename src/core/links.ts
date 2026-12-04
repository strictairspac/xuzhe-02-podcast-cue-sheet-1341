import type { Chapter, ChapterLink, Handoff, Snapshot, State } from './types'

/** 当前生效的签发版本：最新一版未撤回的记录。 */
export function activeHandoff(state: State): Handoff | undefined {
  return state.handoffs.find(handoff => !handoff.withdrawn)
}

export function handoffOf(state: State, runId: string): Handoff | undefined {
  return state.handoffs.find(handoff => handoff.runId === runId)
}

/** 演算结果里的章节起点；旧快照缺少章节字段时按结论回退解析。 */
export function runChapters(run: Snapshot | undefined): Chapter[] {
  if (!run) return []
  if (Array.isArray(run.result.chapters) && run.result.chapters.length) return run.result.chapters
  const cuts = run.result.findings.filter(finding => finding.tone === 'good')
  return [
    { id: 'opening', label: '开场', at: 0 },
    ...cuts.map(finding => {
      const [minute, second] = finding.value.split(':').map(Number)
      return { id: finding.id, label: finding.title, at: (minute || 0) * 60 + (second || 0) }
    }),
  ]
}

/** 上一版在册的所有旧链接：重签发版时要为它们逐一选择去处，失效的也可以重新指派。 */
export function carriedLinks(state: State): ChapterLink[] {
  const handoff = activeHandoff(state)
  if (!handoff) return []
  const ids = Object.keys(handoff.destinations)
  return state.links.filter(link => ids.includes(link.id))
}

/** 本章在本版里对应的链接：本版新发的链接和切换到本章的旧链接。 */
export function linksForChapter(handoff: Handoff | undefined, chapterId: string, links: ChapterLink[]): ChapterLink[] {
  if (!handoff) return []
  const ids = Object.keys(handoff.destinations).filter(linkId => handoff.destinations[linkId] === chapterId)
  return ids.map(linkId => links.find(link => link.id === linkId)).filter((link): link is ChapterLink => Boolean(link))
}

/** 查看某版时，本章应列出的链接：生效版列出全部去处，历史版只列本版自己发的链接。 */
export function versionChapterLinks(handoff: Handoff | undefined, active: Handoff | undefined, chapterId: string, links: ChapterLink[]): ChapterLink[] {
  if (!handoff) return []
  if (handoff === active) return linksForChapter(handoff, chapterId, links)
  // 已撤回的一版，其链接统一列在“未在册链接”里，避免在两处重复。
  if (handoff.withdrawn) return []
  const linkId = handoff.issued[chapterId]
  if (!linkId) return []
  const link = links.find(item => item.id === linkId)
  return link ? [link] : []
}

export type LinkStatus =
  | { kind: 'active'; handoff: Handoff; chapter: Chapter; link: ChapterLink }
  | { kind: 'invalid'; handoff: Handoff; link: ChapterLink }
  | { kind: 'withdrawn'; link: ChapterLink }
  | { kind: 'unpublished'; link?: ChapterLink }
  | { kind: 'unknown' }

/** 按当前生效版本解析一条站内链接。 */
export function resolveLink(state: State, linkId: string): LinkStatus {
  const link = state.links.find(item => item.id === linkId)
  const handoff = activeHandoff(state)
  if (!link) return handoff ? { kind: 'unknown' } : { kind: 'unpublished' }
  if (!handoff) {
    if (handoffOf(state, link.issuedIn)?.withdrawn) return { kind: 'withdrawn', link }
    return { kind: 'unpublished', link }
  }
  if (Object.prototype.hasOwnProperty.call(handoff.destinations, linkId)) {
    const chapterId = handoff.destinations[linkId]
    const chapter = chapterId ? handoff.chapters.find(item => item.id === chapterId) : undefined
    if (!chapter) return { kind: 'invalid', handoff, link }
    return { kind: 'active', handoff, chapter, link }
  }
  const own = handoffOf(state, link.issuedIn)
  if (own?.withdrawn) return { kind: 'withdrawn', link }
  return { kind: 'invalid', handoff, link }
}

export function chapterUrl(linkId: string) {
  return location.origin + '/handoff/link/' + encodeURIComponent(linkId)
}

export function timecode(seconds: number) {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
