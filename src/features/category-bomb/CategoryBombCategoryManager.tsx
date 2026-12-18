import { useEffect, useMemo, useState } from 'react'
import type { CategoryBombCategory } from '../../domain/categoryBombCategories'
import { buildCategoryBombAiPrompt, normalizeCategoryBombCategoryCount, type CategoryBombDifficulty } from './categoryBombAiPrompt'
import { parseCategoryBombLibraryJson } from './categoryBombCategoryParser'
import { categoryBombCategoryRepository, type CategoryBombCategoryRepository } from './categoryBombCategoryDb'

interface CategoryBombCategoryManagerProps {
  onBack: () => void
  onChanged?: (categories: CategoryBombCategory[]) => void
  repository?: CategoryBombCategoryRepository
}

function categoryId(label: string): string {
  const slug = label.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'category'
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
  return `custom-${slug}-${suffix}`
}

export default function CategoryBombCategoryManager({
  onBack,
  onChanged,
  repository = categoryBombCategoryRepository,
}: CategoryBombCategoryManagerProps) {
  const [categories, setCategories] = useState<CategoryBombCategory[]>([])
  const [tab, setTab] = useState<'manual' | 'import'>('manual')
  const [newLabel, setNewLabel] = useState('')
  const [jsonText, setJsonText] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [brief, setBrief] = useState('')
  const [categoryCount, setCategoryCount] = useState('25')
  const [difficulty, setDifficulty] = useState<CategoryBombDifficulty>('mixed')
  const [copied, setCopied] = useState(false)
  const parsedImport = useMemo(() => jsonText.trim() ? parseCategoryBombLibraryJson(jsonText) : null, [jsonText])
  const prompt = useMemo(() => buildCategoryBombAiPrompt(brief, { categoryCount: Number(categoryCount), difficulty }), [brief, categoryCount, difficulty])

  async function refresh() {
    const next = await repository.list()
    setCategories(next)
    onChanged?.(next)
    return next
  }

  useEffect(() => {
    let active = true
    void repository.list().then((next) => {
      if (!active) return
      setCategories(next)
      onChanged?.(next)
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'The category library could not be opened.')
    })
    return () => { active = false }
  }, [onChanged, repository])

  async function addCategory() {
    const label = newLabel.trim().replace(/\s+/g, ' ')
    setError('')
    if (!label) {
      setError('The category needs a label.')
      return
    }
    try {
      await repository.put({ id: categoryId(label), label, source: 'custom', enabled: true })
      await refresh()
      setNewLabel('')
      setMessage('Category added and enabled.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The category could not be saved.')
    }
  }

  async function toggleCategory(category: CategoryBombCategory) {
    setError('')
    try {
      await repository.setEnabled(category.id, !category.enabled)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The category could not be updated.')
    }
  }

  async function renameCategory(category: CategoryBombCategory) {
    const label = window.prompt('Rename category', category.label)?.trim()
    if (!label || label === category.label) return
    try {
      await repository.rename(category.id, label)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The category could not be renamed.')
    }
  }

  async function deleteCategory(category: CategoryBombCategory) {
    if (!window.confirm(`Delete “${category.label}”?`)) return
    try {
      await repository.delete(category.id)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The category could not be deleted.')
    }
  }

  async function importCategories() {
    if (!parsedImport?.ok) return
    setError('')
    try {
      for (const category of parsedImport.categories) {
        await repository.put({
          id: categoryId(category.label),
          label: category.label,
          source: 'custom',
          enabled: true,
          exampleAnswers: category.exampleAnswers,
        })
      }
      await refresh()
      setJsonText('')
      setTab('manual')
      setMessage(`${parsedImport.categories.length} categories imported and enabled.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The categories could not be imported.')
    }
  }

  async function copyPrompt() {
    const normalized = normalizeCategoryBombCategoryCount(Number(categoryCount))
    setCategoryCount(String(normalized))
    await navigator.clipboard.writeText(prompt)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2400)
  }

  return <main className="screen category-bomb-library" aria-labelledby="category-bomb-library-title">
    <nav className="topbar"><button className="text-button" type="button" onClick={onBack}>← Back to setup</button><span>Category Bomb</span></nav>
    <header className="screen-heading"><span className="eyebrow">Your prompt shelf</span><h1 id="category-bomb-library-title">Category library</h1><p>Add open-ended prompts, choose which ones are active, or generate a group-specific set with AI.</p></header>

    {error && <p className="error-box" role="alert" data-tone="danger">{error}</p>}
    {message && <p className="status-message" role="status" data-tone="success">{message}</p>}

    <section className="panel" data-surface="library-board" aria-label="Category Bomb category library">
      <div className="tabs" role="tablist" aria-label="Category input method" data-surface="segmented-control">
        <button type="button" role="tab" aria-selected={tab === 'manual'} onClick={() => setTab('manual')}>Add manually</button>
        <button type="button" role="tab" aria-selected={tab === 'import'} onClick={() => setTab('import')}>Import AI JSON</button>
      </div>
      {tab === 'manual' ? <div className="stack" role="region" aria-label="Manual category editor" data-surface="editor-card">
        <label>New category<input value={newLabel} maxLength={80} placeholder="e.g. Things found in a kitchen" onChange={(event) => setNewLabel(event.target.value)} /></label>
        <button className="button" type="button" onClick={() => void addCategory()}>Add category</button>
      </div> : <div className="stack" role="region" aria-label="Import generated categories" data-surface="editor-card">
        <label>Generated category JSON<textarea rows={12} value={jsonText} onChange={(event) => setJsonText(event.target.value)} /></label>
        {parsedImport && !parsedImport.ok && <p className="error-box" role="alert" data-tone="danger">{parsedImport.error}</p>}
        {parsedImport?.ok && <p className="import-preview" data-tone="success"><strong>{parsedImport.libraryName}</strong> · {parsedImport.categories.length} categories ready</p>}
        <button className="button" type="button" disabled={!parsedImport?.ok} onClick={() => void importCategories()}>Import categories</button>
      </div>}

      <div className="saved-packs category-bomb-library-list">
        <h2>Library</h2>
        {categories.length === 0 ? <p className="muted">No categories yet.</p> : categories.map((category) => <article className="saved-pack" data-surface="category-card" key={category.id} aria-labelledby={`category-${category.id}`}>
          <label className="category-bomb-library-toggle"><input aria-label={category.label} type="checkbox" checked={category.enabled} onChange={() => void toggleCategory(category)} /><span><strong id={`category-${category.id}`}>{category.label}</strong><small>{category.source === 'custom' ? 'Custom' : 'Built in'}</small></span></label>
          {category.exampleAnswers && <p className="muted">{category.exampleAnswers.join(' · ')}</p>}
          {category.source === 'custom' && <div className="action-row"><button type="button" onClick={() => void renameCategory(category)}>Rename</button><button className="danger" type="button" onClick={() => void deleteCategory(category)}>Delete</button></div>}
        </article>)}
      </div>
    </section>

    <aside className="ai-helper category-bomb-ai-helper" data-surface="prompt-card" aria-labelledby="category-bomb-ai-title">
      <div><span className="eyebrow">Party Brief → Playable Prompts</span><h2 id="category-bomb-ai-title">Generate a category library</h2><p>Describe the people and occasion. AI will curate broad prompts instead of answer cards.</p></div>
      <label>Party brief<textarea rows={4} value={brief} placeholder="e.g. Filipino family reunion, ages 12–60, easy to medium" onChange={(event) => { setBrief(event.target.value); setCopied(false) }} /></label>
      <label>Category count<input type="number" min="5" max="100" value={categoryCount} onChange={(event) => { setCategoryCount(event.target.value); setCopied(false) }} onBlur={() => setCategoryCount(String(normalizeCategoryBombCategoryCount(Number(categoryCount))))} /></label>
      <label>Difficulty<select value={difficulty} onChange={(event) => { setDifficulty(event.target.value as CategoryBombDifficulty); setCopied(false) }}><option value="easy">Easy</option><option value="mixed">Mixed</option><option value="hard">Hard</option></select></label>
      <button className="button" type="button" onClick={() => void copyPrompt()}>Copy Category Bomb AI prompt</button>
      {copied && <span className="copy-status" role="status" data-tone="success">Prompt copied</span>}
    </aside>
  </main>
}
