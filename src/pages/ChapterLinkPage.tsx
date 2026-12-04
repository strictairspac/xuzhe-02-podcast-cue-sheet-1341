import { Link, Navigate, useParams } from 'react-router-dom'
import { resolveLink, timecode } from '../core/links'
import { meta } from '../core/workspace'
import { useWorkspace } from '../store'
import { StatusPill } from '../library'
import SectionHead from '../components/SectionHead'

/** 站内链接入口：可跳转时回到发布单并定位到章起点，否则说明链接状态。 */
export default function ChapterLinkPage() {
  const state = useWorkspace()
  const { linkId = '' } = useParams()
  const status = resolveLink(state, linkId)

  if (status.kind === 'active') {
    return <Navigate replace to={'/handoff?run=' + encodeURIComponent(status.handoff.runId) + '&chapter=' + encodeURIComponent(status.chapter.id) + '&link=' + encodeURIComponent(linkId)} />
  }

  const message = {
    invalid: '这条链接已失效：新版签发时没有为它选择去处，也不会按章名猜测。请联系责任编辑确认新的章节点。',
    withdrawn: '这条链接已下架：它属于被撤回的新版。在册链接已恢复上一版的去处。',
    unpublished: '这条链接暂未生效：当前没有生效的签发版本，或签发还未完成。',
    unknown: '当前工作区没有这条链接，可能来自另一台设备，或浏览器存储已被清空。',
  }[status.kind]

  return <main>
    <SectionHead title="章节链接" hint="站内链接会定位到当前生效版本的章起点。" />
    <section className="panel link-target">
      <StatusPill tone={status.kind === 'invalid' || status.kind === 'withdrawn' ? 'warn' : 'neutral'}>
        {status.kind === 'invalid' ? '已失效' : status.kind === 'withdrawn' ? '已下架' : '未生效'}
      </StatusPill>
      {status.kind !== 'unknown' && status.link && <p className="signed-note">这条链接原本指向《{status.link.label}》，起点 {timecode(status.link.at)}。</p>}
      <p>{message}</p>
      <div className="actions"><Link className="app-link" to="/handoff">打开{meta.modules[3]}</Link></div>
    </section>
  </main>
}
