import { useMemo, useState } from 'react'
import {
  buildAiPackPrompt,
  normalizeAiPackItemCount,
  type AiPackGame,
  type ImpostorHintDifficulty,
} from './aiPrompt'

const impostorHintDifficulties: Array<{
  value: ImpostorHintDifficulty
  label: string
  description: string
}> = [
  { value: 'easy', label: 'Easy', description: 'Very related' },
  { value: 'normal', label: 'Normal', description: 'Balanced clues' },
  { value: 'hard', label: 'Hard', description: 'Distant connections' },
]

export default function AiPromptHelper() {
  const [topic, setTopic] = useState('')
  const [game, setGame] = useState<AiPackGame>('impostor')
  const [charadesMode, setCharadesMode] = useState<'classic' | 'henyo' | 'one-word' | 'team-relay'>('classic')
  const [impostorHintDifficulty, setImpostorHintDifficulty] = useState<ImpostorHintDifficulty>('normal')
  const [itemCounts, setItemCounts] = useState<Record<AiPackGame, string>>({ impostor: '25', charades: '50' })
  const [copied, setCopied] = useState(false)
  const itemCountText = itemCounts[game]
  const itemCount = itemCountText.trim() ? Number(itemCountText) : undefined
  const prompt = useMemo(
    () => buildAiPackPrompt(topic, {
      game,
      mode: game === 'charades' ? charadesMode : undefined,
      impostorHintDifficulty: game === 'impostor' ? impostorHintDifficulty : undefined,
      itemCount,
    }),
    [charadesMode, game, impostorHintDifficulty, itemCount, topic],
  )

  function normalizeItemCount() {
    const normalized = normalizeAiPackItemCount(itemCount, game)
    setItemCounts((current) => ({ ...current, [game]: String(normalized) }))
  }

  async function copyPrompt() {
    normalizeItemCount()
    await navigator.clipboard.writeText(prompt)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2400)
  }

  return (
    <aside className="ai-helper" data-surface="prompt-card" aria-labelledby="ai-helper-title">
      <div>
        <span className="eyebrow">Bring your own AI</span>
        <h3 id="ai-helper-title">Generate a ready-to-import pack</h3>
        <p>Copy a precise prompt for ChatGPT, Gemini, or Claude.</p>
      </div>
      <label>Game format<select aria-label="Game format" value={game} onChange={(event) => { setGame(event.target.value as AiPackGame); setCopied(false) }}>
        <option value="impostor">Impostor</option>
        <option value="charades">Forehead Charades</option>
      </select></label>
      <label>Word count<input
        aria-label="Word count"
        type="number"
        min="1"
        max="100"
        step="1"
        value={itemCountText}
        onChange={(event) => { setItemCounts((current) => ({ ...current, [game]: event.target.value })); setCopied(false) }}
        onBlur={normalizeItemCount}
      /></label>
      {game === 'charades' && <label>Charades mode<select aria-label="Charades mode" value={charadesMode} onChange={(event) => { setCharadesMode(event.target.value as typeof charadesMode); setCopied(false) }}>
        <option value="classic">Classic</option>
        <option value="henyo">Henyo</option>
        <option value="one-word">One-Word</option>
        <option value="team-relay">Team Relay</option>
      </select></label>}
      {game === 'impostor' && <fieldset className="ai-difficulty"><legend>Hint difficulty</legend>
        {impostorHintDifficulties.map(({ value, label, description }) => <label key={value}>
          <input
            type="radio"
            name="impostor-hint-difficulty"
            value={value}
            checked={impostorHintDifficulty === value}
            onChange={() => { setImpostorHintDifficulty(value); setCopied(false) }}
          />
          <span><strong>{label}</strong><small>{description}</small></span>
        </label>)}
      </fieldset>}
      <label>Pack topic<input aria-label="Pack topic" value={topic} placeholder="e.g. Valorant Agents" onChange={(event) => { setTopic(event.target.value); setCopied(false) }} /></label>
      <button className="button" type="button" onClick={() => void copyPrompt()}>Copy AI prompt</button>
      {copied && <span className="copy-status" role="status" data-tone="success">Prompt copied</span>}
    </aside>
  )
}
