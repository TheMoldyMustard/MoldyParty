import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import { usePreferencesStore } from '../store/preferencesStore'
import AppearanceSelector from './AppearanceSelector'

interface SettingsPanelProps {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLButtonElement | null>
}

export default function SettingsPanel({ open, onClose, returnFocusRef }: SettingsPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const appearance = usePreferencesStore((state) => state.appearance)
  const setAppearance = usePreferencesStore((state) => state.setAppearance)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const returnFocus = returnFocusRef.current
    const siblings = Array.from(dialog.parentElement?.children ?? []).filter((element) => element !== dialog) as HTMLElement[]
    siblings.forEach((element) => { element.inert = true })
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    closeRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([type="radio"]):not([disabled]), input[type="radio"]:checked:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      siblings.forEach((element) => { element.inert = false })
      if (dialog.open && typeof dialog.close === 'function') dialog.close()
      returnFocus?.focus()
    }
  }, [onClose, open, returnFocusRef])

  if (!open) return null

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  return <dialog
    ref={dialogRef}
    className="session-dialog settings-panel"
    aria-labelledby="settings-title"
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={handleBackdropClick}
  >
    <div className="settings-panel__heading">
      <div><span className="eyebrow">Make it yours</span><h2 id="settings-title">Settings</h2></div>
      <button ref={closeRef} className="icon-button settings-panel__close" type="button" aria-label="Close settings" onClick={onClose}>×</button>
    </div>
    <section className="settings-panel__section" aria-labelledby="appearance-settings-title">
      <div><h3 id="appearance-settings-title">Appearance</h3><p className="muted">Choose a look for every MoldyParty screen.</p></div>
      <AppearanceSelector value={appearance} onChange={setAppearance} variant="full" label="Appearance" name="settings-appearance" />
    </section>
  </dialog>
}
