import type { Handoff, Snapshot } from './types'
import { meta } from './workspace'
import { chapterUrl, resolveLink, timecode } from './links'
import { workspace } from './state'

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  const state = workspace.state()
  const links = handoff ? Object.keys(handoff.destinations).map(id => {
    const status = resolveLink(state, id)
    return {
      id,
      url: chapterUrl(id),
      issuedHere: Object.values(handoff.issued).includes(id),
      status: status.kind,
      currentDestination: status.kind === 'active' ? { chapter: status.chapter.label, at: timecode(status.chapter.at) } : null,
      versionDestination: handoff.destinations[id],
    }
  }) : []
  const text = JSON.stringify({
    workspace: meta.title,
    run,
    handoff: handoff ?? null,
    links,
    currentActive: state.handoffs.find(row => !row.withdrawn)?.runId ?? null,
  }, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
