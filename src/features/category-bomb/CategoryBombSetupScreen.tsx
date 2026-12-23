import { useEffect, useRef, useState } from 'react'
import { deriveCategoryBombDisplayMode, validateCategoryBombSettings, type CategoryBombCategoryChangeMode, type CategoryBombTimerDisplay, type CategoryBombTurnPolicy } from '../../domain/categoryBomb'
import { builtInCategoryBombCategories, type CategoryBombCategory, type CategoryBombPrompt } from '../../domain/categoryBombCategories'
import { categoryBombStore, DEFAULT_CATEGORY_BOMB_PASS_TIME_BONUS } from '../../store/categoryBombStore'
import { appStore } from '../../store/appStore'
import { usePreferencesStore } from '../../store/preferencesStore'
import { categoryBombCategoryRepository, type CategoryBombCategoryRepository } from './categoryBombCategoryDb'

export interface CategoryBombSetupDraft {
  playerNames: string[]
  turnPolicy: CategoryBombTurnPolicy
  passTimeBonusEnabled: boolean
  passTimeBonusMinSeconds: number
  passTimeBonusMaxSeconds: number
  timerDisplay: CategoryBombTimerDisplay
  fuseMinSeconds: number
  fuseMaxSeconds: number
  categoryChangeMode: CategoryBombCategoryChangeMode
  categoryChangeChancePercent: number
  categoryPool: CategoryBombPrompt[]
}

interface CategoryBombSetupScreenProps {
  onBack: () => void
  initialPlayerNames?: string[]
  initialTurnPolicy?: CategoryBombTurnPolicy
  initialPassTimeBonusEnabled?: boolean
  initialPassTimeBonusMinSeconds?: number
  initialPassTimeBonusMaxSeconds?: number
  initialTimerDisplay?: CategoryBombTimerDisplay
  initialFuseMinSeconds?: number
  initialFuseMaxSeconds?: number
  initialCategoryChangeMode?: CategoryBombCategoryChangeMode
  initialCategoryChangeChancePercent?: number
  initialCategoryPool?: CategoryBombPrompt[]
  playerRemovalLocked?: boolean
  categoryRepository?: CategoryBombCategoryRepository
  onManageCategories?: (draft: CategoryBombSetupDraft) => void
}

export default function CategoryBombSetupScreen({
  onBack,
  initialPlayerNames = ['', '', ''],
  initialTurnPolicy = 'fair-cycle',
  initialPassTimeBonusEnabled = false,
  initialPassTimeBonusMinSeconds = 0.5,
  initialPassTimeBonusMaxSeconds = 3,
  initialTimerDisplay = 'hidden',
  initialFuseMinSeconds = 60,
  initialFuseMaxSeconds = 120,
  initialCategoryChangeMode = 'off',
  initialCategoryChangeChancePercent = 50,
  initialCategoryPool,
  playerRemovalLocked = false,
  categoryRepository = categoryBombCategoryRepository,
  onManageCategories,
}: CategoryBombSetupScreenProps) {
  const [names, setNames] = useState(initialPlayerNames)
  const [turnPolicy, setTurnPolicy] = useState<CategoryBombTurnPolicy>(initialTurnPolicy)
  const [passTimeBonusEnabled, setPassTimeBonusEnabled] = useState(initialPassTimeBonusEnabled)
  const [passTimeBonusMinSeconds, setPassTimeBonusMinSeconds] = useState(String(initialPassTimeBonusMinSeconds))
  const [passTimeBonusMaxSeconds, setPassTimeBonusMaxSeconds] = useState(String(initialPassTimeBonusMaxSeconds))
  const [timerDisplay, setTimerDisplay] = useState<CategoryBombTimerDisplay>(initialTimerDisplay)
  const [fuseMinSeconds, setFuseMinSeconds] = useState(String(initialFuseMinSeconds))
  const [fuseMaxSeconds, setFuseMaxSeconds] = useState(String(initialFuseMaxSeconds))
  const [categoryChangeMode, setCategoryChangeMode] = useState<CategoryBombCategoryChangeMode>(initialCategoryChangeMode)
  const [categoryChangeChancePercent, setCategoryChangeChancePercent] = useState(String(initialCategoryChangeChancePercent))
  const [errors, setErrors] = useState<string[]>([])
  const initialCategoryPoolRef = useRef(initialCategoryPool)
  const enabledCategoryIdsRef = useRef(new Set(initialCategoryPool?.map((category) => category.id) ?? builtInCategoryBombCategories.map((category) => category.id)))
  const [categories, setCategories] = useState<CategoryBombCategory[]>(() => {
    if (!initialCategoryPool || initialCategoryPool.length === 0) return builtInCategoryBombCategories
    return initialCategoryPool.map((category) => ({ ...category, source: 'custom', enabled: true }))
  })
  const soundEnabled = usePreferencesStore((state) => state.soundEnabled)
  const hapticsEnabled = usePreferencesStore((state) => state.hapticsEnabled)
  const setSoundEnabled = usePreferencesStore((state) => state.setSoundEnabled)
  const setHapticsEnabled = usePreferencesStore((state) => state.setHapticsEnabled)
  const displayMode = deriveCategoryBombDisplayMode(names.length)

  useEffect(() => {
    let active = true
    void categoryRepository.list().then((saved) => {
      if (!active) return
      const initial = initialCategoryPoolRef.current
      const savedIds = new Set(saved.map((category) => category.id))
      const missing = (initial ?? []).filter((category) => !savedIds.has(category.id)).map((category) => ({
        ...category,
        source: 'custom' as const,
        enabled: true,
      }))
      const selectedIds = initial ? new Set(initial.map((category) => category.id)) : null
      const next = [...saved, ...missing].map((category) => selectedIds ? { ...category, enabled: selectedIds.has(category.id) } : category)
      enabledCategoryIdsRef.current = new Set(next.filter((category) => category.enabled).map((category) => category.id))
      setCategories(next)
    }).catch(() => {
      if (!active) return
      const initial = initialCategoryPoolRef.current
      const next = initial?.map((category) => ({ ...category, source: 'custom' as const, enabled: true })) ?? builtInCategoryBombCategories
      enabledCategoryIdsRef.current = new Set(next.filter((category) => category.enabled).map((category) => category.id))
      setCategories(next)
    })
    return () => { active = false }
  }, [categoryRepository])

  function toggleCategory(category: CategoryBombCategory) {
    const enabled = !category.enabled
    if (enabled) enabledCategoryIdsRef.current.add(category.id)
    else enabledCategoryIdsRef.current.delete(category.id)
    setCategories((current) => current.map((candidate) => candidate.id === category.id ? { ...candidate, enabled } : candidate))
    void categoryRepository.setEnabled(category.id, enabled).catch((error) => {
      setErrors([error instanceof Error ? error.message : 'The category preference could not be saved.'])
    })
  }

  function start() {
    const enteredMinMs = passTimeBonusMinSeconds.trim() === '' ? Number.NaN : Number(passTimeBonusMinSeconds) * 1_000
    const enteredMaxMs = passTimeBonusMaxSeconds.trim() === '' ? Number.NaN : Number(passTimeBonusMaxSeconds) * 1_000
    const enteredRangeIsValid = [enteredMinMs, enteredMaxMs].every((value) => (
      Number.isFinite(value) && value >= 0 && value <= 10_000 && Number.isInteger(value / 100)
    )) && enteredMinMs <= enteredMaxMs
    const passTimeBonusMinMs = !passTimeBonusEnabled && !enteredRangeIsValid
      ? DEFAULT_CATEGORY_BOMB_PASS_TIME_BONUS.minMs
      : enteredMinMs
    const passTimeBonusMaxMs = !passTimeBonusEnabled && !enteredRangeIsValid
      ? DEFAULT_CATEGORY_BOMB_PASS_TIME_BONUS.maxMs
      : enteredMaxMs
    const enteredFuseMinSeconds = fuseMinSeconds.trim() === '' ? Number.NaN : Number(fuseMinSeconds)
    const enteredFuseMaxSeconds = fuseMaxSeconds.trim() === '' ? Number.NaN : Number(fuseMaxSeconds)
    const enteredCategoryChangeChancePercent = categoryChangeChancePercent.trim() === '' ? Number.NaN : Number(categoryChangeChancePercent)
    const retainedCategoryChangeChancePercent = categoryChangeMode !== 'chance'
      && (!Number.isInteger(enteredCategoryChangeChancePercent) || enteredCategoryChangeChancePercent < 1 || enteredCategoryChangeChancePercent > 99)
      ? 50
      : enteredCategoryChangeChancePercent
    const settings = {
      turnPolicy,
      passTimeBonusEnabled,
      passTimeBonusMinMs,
      passTimeBonusMaxMs,
      timerDisplay,
      fuseMinSeconds: enteredFuseMinSeconds,
      fuseMaxSeconds: enteredFuseMaxSeconds,
      categoryChangeMode,
      categoryChangeChancePercent: retainedCategoryChangeChancePercent,
      players: names.map((name, index) => ({ id: `category-player-${index + 1}`, name, seat: null })),
    }
    const categoryPool = categories.filter((category) => enabledCategoryIdsRef.current.has(category.id)).map(({ id, label }) => ({ id, label }))
    const nextErrors = [
      ...validateCategoryBombSettings(settings),
      ...(categoryPool.length === 0 ? ['Choose at least one category.'] : []),
      ...(categoryChangeMode !== 'off' && categoryPool.length < 2 ? ['Category Shuffle needs at least two enabled categories.'] : []),
    ]
    setErrors(nextErrors)
    if (nextErrors.length > 0) return
    categoryBombStore.getState().startSetup(names, turnPolicy, {
      enabled: passTimeBonusEnabled,
      minMs: settings.passTimeBonusMinMs,
      maxMs: settings.passTimeBonusMaxMs,
    }, {
      display: timerDisplay,
      minSeconds: enteredFuseMinSeconds,
      maxSeconds: enteredFuseMaxSeconds,
    }, categoryPool, {
      mode: categoryChangeMode,
      chancePercent: retainedCategoryChangeChancePercent,
    })
    appStore.getState().setActiveGame('category-bomb')
  }

  return <main className="screen screen--category-bomb-setup" data-surface="setup-board">
    <nav className="topbar"><button className="text-button" type="button" onClick={onBack}>← MoldyParty</button><span>New game</span></nav>
    <header className="screen-heading"><span className="eyebrow">Think fast. Pass faster.</span><h1>Category Bomb</h1><p>Name something that fits, tap the bomb, and pass the phone before it explodes.</p></header>

    <section className="setup-section" data-surface="setup-card" data-state={playerRemovalLocked ? 'add-rename' : 'editable'} aria-labelledby="category-bomb-players">
      <div className="section-heading"><div><span className="step-number">01</span><h2 id="category-bomb-players">Who’s playing?</h2></div><span className="muted">2 minimum · 24 characters</span></div>
      {playerRemovalLocked && <p className="muted">Names can be edited and new players can be added. Removing players is disabled to preserve session statistics.</p>}
      <div className="player-list category-bomb-player-list">
        {names.map((name, index) => <div className="player-input" key={index}>
          <span className="player-number" aria-hidden="true">{index + 1}</span>
          <label className="sr-only" htmlFor={`category-player-${index}`}>Player {index + 1} name</label>
          <input id={`category-player-${index}`} value={name} placeholder={`Player ${index + 1}`} autoComplete="off" onChange={(event) => {
            const nextName = [...event.target.value].slice(0, 24).join('')
            setNames((current) => current.map((item, itemIndex) => itemIndex === index ? nextName : item))
          }} />
          {!playerRemovalLocked && names.length > 2 && <button className="icon-button" type="button" aria-label={`Remove player ${index + 1}`} onClick={() => setNames((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button>}
        </div>)}
      </div>
      <button className="button button--secondary button--wide" type="button" aria-label="Add player" onClick={() => setNames((current) => [...current, ''])}>＋ Add player</button>
    </section>

    <section className="setup-section category-bomb-category-picker" data-surface="setup-card" aria-labelledby="category-bomb-categories">
      <div className="section-heading"><div><span className="step-number">02</span><h2 id="category-bomb-categories">Choose categories</h2></div>{onManageCategories && <button className="text-button" type="button" onClick={() => onManageCategories({
        playerNames: names,
        turnPolicy,
        passTimeBonusEnabled,
        passTimeBonusMinSeconds: Number(passTimeBonusMinSeconds),
        passTimeBonusMaxSeconds: Number(passTimeBonusMaxSeconds),
        timerDisplay,
        fuseMinSeconds: Number(fuseMinSeconds),
        fuseMaxSeconds: Number(fuseMaxSeconds),
        categoryChangeMode,
        categoryChangeChancePercent: Number(categoryChangeChancePercent),
        categoryPool: categories.filter((category) => enabledCategoryIdsRef.current.has(category.id)).map(({ id, label }) => ({ id, label })),
      })}>Manage category library</button>}</div>
      <p className="muted">Each new bomb randomly picks from the enabled categories.</p>
      <div className="category-bomb-category-grid">
        {categories.map((category) => <label className="category-bomb-category-option" data-selected={category.enabled} key={category.id}>
          <input aria-label={category.label} type="checkbox" checked={category.enabled} onChange={() => toggleCategory(category)} />
          <span><strong>{category.label}</strong><small>{category.source === 'custom' ? 'Custom' : 'Built in'}</small></span>
        </label>)}
      </div>
      <div className="category-bomb-category-actions"><button className="text-button" type="button" onClick={() => {
        enabledCategoryIdsRef.current = new Set(categories.map((category) => category.id))
        setCategories((current) => current.map((category) => ({ ...category, enabled: true })))
        categories.forEach((category) => { void categoryRepository.setEnabled(category.id, true) })
      }}>Select all</button><button className="text-button" type="button" onClick={() => {
        enabledCategoryIdsRef.current = new Set()
        setCategories((current) => current.map((category) => ({ ...category, enabled: false })))
        categories.forEach((category) => { void categoryRepository.setEnabled(category.id, false) })
      }}>Clear</button><span className="muted">{categories.filter((category) => category.enabled).length} enabled</span></div>
    </section>

    <section className="setup-section" data-surface="setup-card" aria-labelledby="category-bomb-layout">
      <div className="section-heading"><div><span className="step-number">03</span><h2 id="category-bomb-layout">Screen layout</h2></div></div>
      <div className={`category-bomb-mode-notice category-bomb-mode-notice--${displayMode}`} role="status" aria-label="Screen layout mode" data-surface="mode-notice" data-state={displayMode} aria-live="polite">
        <strong>{displayMode === 'radial' ? 'Radial board' : 'Large group — current name only'}</strong>
        <p>{displayMode === 'radial' ? 'Arrange names around the phone so the arrow points toward each person.' : 'For 13+ players, the arrow and seating board are hidden. Pass the phone to the large name shown.'}</p>
      </div>
    </section>

    <section className="setup-section" data-surface="setup-card" aria-labelledby="category-bomb-rules">
      <div className="section-heading"><div><span className="step-number">04</span><h2 id="category-bomb-rules">Turn rules</h2></div></div>
      <fieldset className="rule-group" data-surface="rule-card"><legend>Picking players</legend>
        <label className="switch-row" data-selected={turnPolicy === 'fair-cycle'}><span><strong>Fair cycle</strong><small>Everyone plays once before the list reshuffles</small></span><input type="radio" name="category-turn-policy" checked={turnPolicy === 'fair-cycle'} onChange={() => setTurnPolicy('fair-cycle')} /></label>
        <label className="switch-row" data-selected={turnPolicy === 'chaos'}><span><strong>Chaos</strong><small>Anyone except the current player may be next</small></span><input type="radio" name="category-turn-policy" checked={turnPolicy === 'chaos'} onChange={() => setTurnPolicy('chaos')} /></label>
      </fieldset>
      <fieldset className="rule-group" data-surface="rule-card"><legend>Category Shuffle</legend>
        <p className="muted">Choose whether a valid pass can give the next player a different category.</p>
        <label className="switch-row" data-selected={categoryChangeMode === 'off'}><span><strong>Off</strong><small>One category for the whole bomb</small></span><input type="radio" name="category-change-mode" checked={categoryChangeMode === 'off'} onChange={() => setCategoryChangeMode('off')} /></label>
        <label className="switch-row" data-selected={categoryChangeMode === 'chance'}><span><strong>Chance</strong><small>Sometimes change after a valid answer</small></span><input type="radio" name="category-change-mode" checked={categoryChangeMode === 'chance'} onChange={() => setCategoryChangeMode('chance')} /></label>
        {categoryChangeMode === 'chance' && <label>Change chance (%)<input aria-label="Change chance (%)" type="number" min="1" max="99" step="1" value={categoryChangeChancePercent} onChange={(event) => setCategoryChangeChancePercent(event.target.value)} /></label>}
        <label className="switch-row" data-selected={categoryChangeMode === 'always'}><span><strong>Every pass</strong><small>Give every next player a new category</small></span><input type="radio" name="category-change-mode" checked={categoryChangeMode === 'always'} onChange={() => setCategoryChangeMode('always')} /></label>
        {categoryChangeMode !== 'off' && <p className="muted">Requires at least two enabled categories.</p>}
      </fieldset>
      <fieldset className="rule-group" data-surface="rule-card"><legend>Bomb timer</legend>
        <p className="muted">Choose how much of the random fuse players can see.</p>
        <label className="switch-row" data-selected={timerDisplay === 'hidden'}><span><strong>Hidden</strong><small>Keep the explosion unpredictable</small></span><input aria-label="Hidden" type="radio" name="category-timer-display" checked={timerDisplay === 'hidden'} onChange={() => setTimerDisplay('hidden')} /></label>
        <label className="switch-row" data-selected={timerDisplay === 'number'}><span><strong>Number</strong><small>Show whole seconds remaining</small></span><input aria-label="Number" type="radio" name="category-timer-display" checked={timerDisplay === 'number'} onChange={() => setTimerDisplay('number')} /></label>
        <label className="switch-row" data-selected={timerDisplay === 'circle'}><span><strong>Circle</strong><small>Show a ring that depletes with the fuse</small></span><input aria-label="Circle" type="radio" name="category-timer-display" checked={timerDisplay === 'circle'} onChange={() => setTimerDisplay('circle')} /></label>
        <label className="switch-row" data-selected={timerDisplay === 'both'}><span><strong>Number and circle</strong><small>Show both countdown styles</small></span><input aria-label="Number and circle" type="radio" name="category-timer-display" checked={timerDisplay === 'both'} onChange={() => setTimerDisplay('both')} /></label>
        <label data-field="fuse">Fuse minimum seconds<input aria-label="Fuse minimum seconds" type="number" min="1" max="600" step="1" value={fuseMinSeconds} onChange={(event) => setFuseMinSeconds(event.target.value)} /></label>
        <label data-field="fuse">Fuse maximum seconds<input aria-label="Fuse maximum seconds" type="number" min="1" max="600" step="1" value={fuseMaxSeconds} onChange={(event) => setFuseMaxSeconds(event.target.value)} /></label>
      </fieldset>
      <fieldset className="rule-group" data-surface="rule-card"><legend>Pass timing</legend>
        <label className="switch-row" data-state={passTimeBonusEnabled ? 'on' : 'off'}><span><strong>Add random time on pass</strong><small>Off by default · 15 seconds maximum added per bomb</small></span><input type="checkbox" checked={passTimeBonusEnabled} onChange={(event) => setPassTimeBonusEnabled(event.target.checked)} /></label>
        <label className={!passTimeBonusEnabled ? 'field--disabled' : undefined}>Minimum seconds<input aria-label="Minimum seconds" type="number" min="0" max="10" step="0.1" disabled={!passTimeBonusEnabled} value={passTimeBonusMinSeconds} onChange={(event) => setPassTimeBonusMinSeconds(event.target.value)} /></label>
        <label className={!passTimeBonusEnabled ? 'field--disabled' : undefined}>Maximum seconds<input aria-label="Maximum seconds" type="number" min="0" max="10" step="0.1" disabled={!passTimeBonusEnabled} value={passTimeBonusMaxSeconds} onChange={(event) => setPassTimeBonusMaxSeconds(event.target.value)} /></label>
      </fieldset>
      <fieldset className="rule-group" data-surface="rule-card"><legend>Device</legend>
        <label className="switch-row"><span><strong>Sound</strong><small>Generated here · applies to all games</small></span><input aria-label="Sound" type="checkbox" checked={soundEnabled} onChange={(event) => setSoundEnabled(event.target.checked)} /></label>
        <label className="switch-row"><span><strong>Haptics</strong><small>When supported</small></span><input type="checkbox" checked={hapticsEnabled} onChange={(event) => setHapticsEnabled(event.target.checked)} /></label>
      </fieldset>
    </section>

    {errors.length > 0 && <div className="error-box" role="alert" data-tone="danger">{errors.map((error) => <p key={error}>{error}</p>)}</div>}
    <button className="button button--hero button--wide" type="button" onClick={start}>{displayMode === 'radial' ? 'Arrange players' : 'Start large-group game'}</button>
  </main>
}
