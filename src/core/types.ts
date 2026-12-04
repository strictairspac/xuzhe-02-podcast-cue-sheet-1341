export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack' }
export type Chapter = { id: string; label: string; at: number }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; chapters?: Chapter[] }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
/** 站内链接：每条签发章节各发一条，之后靠版本里的去向表解析。 */
export type ChapterLink = { id: string; label: string; at: number; issuedIn: string }
/** 一条链接在某个签发版本里的去处；null 表示未选择去处，链接失效。 */
export type Destination = string | null
export type Handoff = {
  runId: string
  at: string
  note: string
  chapters: Chapter[]
  /** 本版为每章新发的链接：章节 id -> 链接 id。 */
  issued: Record<string, string>
  /** 本版解析所有在册链接：链接 id -> 章节 id，或 null（失效）。 */
  destinations: Record<string, Destination>
  withdrawn: boolean
}
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; links: ChapterLink[]; role: Role }
