import { useRef, type KeyboardEvent } from 'react'
import { appearanceModes, type AppearanceMode } from '../theme/appearance'

const appearanceCopy: Record<AppearanceMode, { label: string; description: string }> = {
  light: { label: 'Light', description: 'Warm butter and tabletop colors' },
  coquette: { label: 'Coquette', description: 'Pink, ribbons, and soft lilac details' },
  dark: { label: 'Dark', description: 'Deep plum surfaces for lower light' },
}

interface AppearanceSelectorProps {
  value: AppearanceMode
  onChange: (appearance: AppearanceMode) => void
  variant: 'compact' | 'full'
  label: string
  name: string
}

function AppearanceIcon({ mode }: { mode: AppearanceMode }) {
  if (mode === 'light') return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" /></svg>
  if (mode === 'coquette') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10C8.6 5.8 4 5.5 4 8.4c0 2.4 3.5 3 8 1.6Zm0 0c3.4-4.2 8-4.5 8-1.6 0 2.4-3.5 3-8 1.6Z" /><circle cx="12" cy="10" r="2.2" /><path d="m10.7 12-3 8 4.3-2 4.3 2-3-8" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 15.2A8 8 0 0 1 8.8 4.5 8 8 0 1 0 19.5 15.2Z" /></svg>
}

export default function AppearanceSelector({ value, onChange, variant, label, name }: AppearanceSelectorProps) {
  const groupRef = useRef<HTMLFieldSetElement>(null)

  const handleKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
    const currentIndex = appearanceModes.indexOf(value)
    const next = appearanceModes[(currentIndex + direction + appearanceModes.length) % appearanceModes.length]
    onChange(next)
    groupRef.current?.querySelector<HTMLInputElement>(`input[value="${next}"]`)?.focus()
  }

  return <fieldset
    ref={groupRef}
    className={`appearance-selector appearance-selector--${variant}`}
    role="radiogroup"
    aria-label={label}
    onKeyDown={handleKeyDown}
  >
    <legend className="sr-only">{label}</legend>
    {appearanceModes.map((mode) => <label className="appearance-option" data-selected={value === mode ? 'true' : 'false'} key={mode}>
      <input
        type="radio"
        name={name}
        value={mode}
        aria-label={appearanceCopy[mode].label}
        checked={value === mode}
        onChange={() => onChange(mode)}
      />
      <span className="appearance-option__icon"><AppearanceIcon mode={mode} /></span>
      <span className="appearance-option__copy">
        <strong>{appearanceCopy[mode].label}</strong>
        {variant === 'full' && <small>{appearanceCopy[mode].description}</small>}
      </span>
    </label>)}
  </fieldset>
}
