import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { exportHandoff } from '../core/exports'
import { activeHandoff, chapterUrl, carriedLinks, handoffOf, resolveLink, runChapters, timecode, versionChapterLinks } from '../core/links'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import ResultPanel from '../components/ResultPanel'
import SectionHead from '../components/SectionHead'
import type { ChapterLink, Destination, State } from '../core/types'

function CopyButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  return <Button className="small-button" onClick={() => {
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => setCopied(false))
  }}>{copied ? '已复制' : '复制链接'}</Button>
}

function linkNote(state: State, link: ChapterLink) {
  const status = resolveLink(state, link.id)
  if (status.kind === 'active') return `指向《${status.chapter.label}》${timecode(status.chapter.at)}`
  if (status.kind === 'invalid') return '已失效：本版未选择去处'
  if (status.kind === 'withdrawn') return '已下架：随撤回的新版发布'
  return '未生效'
}

function LinkRow({ state, link }: { state: State; link: ChapterLink }) {
  const url = chapterUrl(link.id)
  return <li className="link-row">
    <div>
      <a className="app-link link-url" href={url}>{url.replace(location.origin, '')}</a>
      <small>《{link.label}》 · {linkNote(state, link)}</small>
    </div>
    <CopyButton url={url} />
  </li>
}

export default function Handoff() {
  const state = useWorkspace()
  const { runs, handoffs, links, role } = state
  const [params] = useSearchParams()
  const [selected, setSelected] = useState(() => params.get('run') ?? '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [destinations, setDestinations] = useState<Record<string, Destination>>({})
  const target = params.get('link') ?? ''
  const run = runs.find(row => row.id === selected) ?? runs[0]
  const active = activeHandoff(state)
  const signed = run ? handoffOf(state, run.id) : undefined
  const chapters = signed && signed.chapters.length ? signed.chapters : runChapters(run)
  const carried = signed ? [] : carriedLinks(state)
  const tapped = target ? resolveLink(state, target) : undefined
  const focus = tapped?.kind === 'active' ? tapped.chapter.id : params.get('chapter') ?? ''

  useEffect(() => {
    if (!target) return
    document.getElementById('chapter-' + focus)?.scrollIntoView({ block: 'center' })
  }, [target, focus, signed])
  // 不在册的链接按当前生效版本如实分类：没选去处的失效，随撤回版本发布的已下架。
  const unlisted = [
    ...links.filter(link => resolveLink(state, link.id).kind === 'invalid'),
    ...links.filter(link => resolveLink(state, link.id).kind === 'withdrawn'),
  ]
  const invalid = unlisted.filter(link => resolveLink(state, link.id).kind === 'invalid')
  const withdrawnLinks = unlisted.filter(link => resolveLink(state, link.id).kind === 'withdrawn')

  function sign() {
    const message = workspace.sign(run.id, note, destinations)
    setError(message)
    if (!message) setDestinations({})
  }

  const destination = (linkId: string) => {
    const value = destinations[linkId]
    return value === undefined || value === null ? '' : value
  }

  return <main>
    <SectionHead title={meta.modules[3]} hint="检查输入快照和演算结论，签发并导出交接凭证。签发后为每章生成可定位到章起点的站内链接。" />
    {run ? <div className="work-grid">
      <div className="result-stack">
        <section className="panel"><h2>演算历史</h2><div className="run-list">{runs.map(row => {
          const version = handoffs.find(handoff => handoff.runId === row.id)
          return <button key={row.id} className="run-choice" aria-pressed={run.id === row.id}
            onClick={() => { setSelected(row.id); setNote(''); setError(''); setDestinations({}) }}>
            <strong>{row.scenario}</strong><small>{rowTime(row.at)} · {row.inputs.length} 条输入{version ? version.withdrawn ? ' · 已撤回' : ' · 已签发' : ''}</small>
          </button>
        })}</div></section>
        <section className="panel">
          <div className="actions"><h2>交接凭证</h2><StatusPill tone={signed ? (signed.withdrawn ? 'warn' : 'good') : 'neutral'}>
            {signed ? (signed.withdrawn ? '已撤回' : '已签发') : '待签发'}</StatusPill></div>
          {signed ? <p className="signed-note">{signed.note}<br /><small>{rowTime(signed.at)}</small></p> :
            <label className="field"><span>交接说明</span><textarea rows={3} disabled={role !== 'reviewer'} value={note} onChange={event => setNote(event.target.value)} /></label>}
          {!signed && carried.length > 0 && <div className="link-assign">
            <h3>旧链接的去处</h3>
            <p>新版签发成功后全部链接一次性切换。请给每条旧链接各选去处；不选去处的标为失效，不会按章名猜测。拆章时逐条选；合章时可以让几条旧链接都指向同一章。</p>
            {carried.map(link => <div className="assign-row" key={link.id}>
              <small>《{link.label}》原起点 {timecode(link.at)}</small>
              <select aria-label={'旧链接 ' + link.label + ' 的去处'} value={destination(link.id)} disabled={role !== 'reviewer'}
                onChange={event => setDestinations({ ...destinations, [link.id]: event.target.value || null })}>
                <option value="">失效（不选去处）</option>
                {chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.label} · {timecode(chapter.at)}</option>)}
              </select>
            </div>)}
          </div>}
          <div className="actions action-row">
            {!signed && <Button primary disabled={role !== 'reviewer'} onClick={sign}>{meta.handoff}</Button>}
            {signed && signed === active && <Button disabled={role !== 'reviewer'} onClick={() => { setError(workspace.withdraw(run.id)); setDestinations({}) }}>撤回这一版</Button>}
            <Button onClick={() => exportHandoff(run, signed)} disabled={!signed || role === 'reader'}>导出凭证</Button>
          </div>
          {error && <p className="feedback" role="alert">{error}</p>}
          {!signed && role !== 'reviewer' && <p>请切换到复核员签发。</p>}
          {signed && signed !== active && !signed.withdrawn && <p>这一版之后已有更新的签发；撤回只对当前生效版本开放。</p>}
          {signed?.withdrawn && <p>这一版的链接已下架；在册链接已恢复上一版的去处，更早版本不受影响。</p>}
          {active && <p>当前生效版本 {rowTime(active.at)}：{active.chapters.length} 章，{links.filter(link => resolveLink(state, link.id).kind === 'active').length} 条链接可跳转。</p>}
          {!active && <p>当前没有生效的签发版本；链接暂不可用。</p>}
        </section>
      </div>
      <div className="result-stack">
        <section className="panel chapter-panel">
          <div className="actions"><h2>{signed ? (signed.withdrawn ? '已撤回章节' : '已签章节') : '待签发章节'}</h2>
            {active && signed && !signed.withdrawn && <StatusPill tone={signed === active ? 'good' : 'neutral'}>{signed === active ? '当前生效' : '对照当前版'}</StatusPill>}</div>
          <ol className="chapter-list">{chapters.map(chapter => {
            const chapterLinks = signed ? versionChapterLinks(signed, active, chapter.id, links) : []
            return <li key={chapter.id} id={'chapter-' + chapter.id} className={focus === chapter.id ? 'chapter-row focused' : 'chapter-row'}>
              <div className="chapter-head"><strong>{chapter.label}</strong><time>{timecode(chapter.at)}</time></div>
              {chapterLinks.length
                ? <ul className="link-list">{chapterLinks.map(link => <LinkRow key={link.id} state={state} link={link} />)}</ul>
                : <small>{signed ? '本版没有链接指向这一章。' : '签发后生成本章链接。'}</small>}
            </li>
          })}</ol>
        </section>
        {(invalid.length > 0 || withdrawnLinks.length > 0) && <section className="panel chapter-panel">
          <h2>未在册链接</h2>
          {invalid.length > 0 && <>
            <h3>已失效</h3>
            <p>这些旧链接在本版签发时没有选择去处，保留原样但不再跳转。</p>
            <ul className="link-list">{invalid.map(link => <LinkRow key={link.id} state={state} link={link} />)}</ul>
          </>}
          {withdrawnLinks.length > 0 && <>
            <h3>已下架</h3>
            <p>这些链接只属于被撤回的新版，恢复上一版后不再可用。</p>
            <ul className="link-list">{withdrawnLinks.map(link => <LinkRow key={link.id} state={state} link={link} />)}</ul>
          </>}
        </section>}
        <ResultPanel result={run.result} />
      </div>
    </div> : <section className="empty">暂无结果。<Link className="app-link" to="/workbench">前往{meta.modules[2]}</Link></section>}
  </main>
}
