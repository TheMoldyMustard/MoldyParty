import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AbortGameDialog from '../features/game/AbortGameDialog'
import { preferencesStore } from '../store/preferencesStore'
import InstallPrompt from './InstallPrompt'
import UpdatePrompt from './UpdatePrompt'

const pwa = vi.hoisted(() => ({
  needRefresh: false,
  setNeedRefresh: vi.fn(),
  updateServiceWorker: vi.fn(async () => undefined),
}))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [pwa.needRefresh, pwa.setNeedRefresh],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: pwa.updateServiceWorker,
  }),
}))

beforeEach(() => {
  preferencesStore.setState({ installPromptDismissed: false })
  pwa.needRefresh = false
  pwa.setNeedRefresh.mockReset()
  pwa.updateServiceWorker.mockClear()
})

describe('global overlays', () => {
  it('opens abort confirmation on Cancel, restores trigger focus, and marks the destructive action', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<AbortGameDialog onConfirm={onConfirm} />)

    const trigger = screen.getByRole('button', { name: 'Abort game' })
    await user.click(trigger)

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('data-surface', 'destructive-dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(within(dialog).getByRole('button', { name: 'Abort game' })).toHaveAttribute('data-intent', 'destructive')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(trigger).toHaveFocus()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirms an abort through the existing callback', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<AbortGameDialog onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Abort game' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abort game' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('shows the install notice, invokes installation, and supports dismissal', async () => {
    const user = userEvent.setup()
    const prompt = vi.fn(async () => undefined)
    const installEvent = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    })
    render(<InstallPrompt />)

    act(() => window.dispatchEvent(installEvent))
    const notice = await screen.findByRole('complementary', { name: 'Install MoldyParty' })
    expect(notice).toHaveAttribute('data-surface', 'pwa-notice')
    await user.click(within(notice).getByRole('button', { name: 'Install' }))
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('complementary', { name: 'Install MoldyParty' })).not.toBeInTheDocument()

    act(() => window.dispatchEvent(installEvent))
    await user.click(await screen.findByRole('button', { name: 'Dismiss install prompt' }))
    expect(preferencesStore.getState().installPromptDismissed).toBe(true)
    expect(screen.queryByRole('complementary', { name: 'Install MoldyParty' })).not.toBeInTheDocument()
  })

  it('shows the update notice and preserves update and dismiss actions', async () => {
    pwa.needRefresh = true
    const user = userEvent.setup()
    render(<UpdatePrompt />)

    const notice = screen.getByRole('complementary', { name: 'App update available' })
    expect(notice).toHaveAttribute('data-surface', 'pwa-notice')
    await user.click(within(notice).getByRole('button', { name: 'Update' }))
    expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true)
    await user.click(within(notice).getByRole('button', { name: 'Dismiss update' }))
    expect(pwa.setNeedRefresh).toHaveBeenCalledWith(false)
  })
})
