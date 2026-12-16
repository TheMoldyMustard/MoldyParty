import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCharadesSession, type CharadesSettings } from '../../domain/charades'
import { charadesStore } from '../../store/charadesStore'
import GetReadyScreen from './GetReadyScreen'
import type { CharadesDeviceController, CharadesDeviceStatus } from './useCharadesDevices'

const settings: CharadesSettings = {
  mode: 'classic', packId: 'test', packName: 'Test Pack', durationSeconds: 60,
  categories: [], vibes: [], motionEnabled: true, henyoTapAnswersEnabled: false, noRepeatEnabled: false,
}

function controller(status: CharadesDeviceStatus): CharadesDeviceController {
  return {
    start: vi.fn().mockResolvedValue(status),
    beginGameplay: vi.fn(),
    disableMotion: vi.fn(),
    stop: vi.fn(),
    getStatus: vi.fn().mockReturnValue(status),
    playOutcome: vi.fn(), playAnswer: vi.fn(), playFoul: vi.fn(), playCountdown: vi.fn(),
  }
}

async function finishCountdown() {
  for (let second = 0; second < 3; second += 1) {
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
  }
}

describe('Get Ready tilt calibration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    charadesStore.setState({ session: createCharadesSession(settings, [
      { word: 'Adobo', category: 'food' }, { word: 'Balut', category: 'food' },
    ], () => 0.99) })
  })

  afterEach(() => {
    charadesStore.setState({ session: null })
    vi.useRealTimers()
  })

  it('holds the countdown until neutral, face-up Correct, and return-neutral calibration finish', async () => {
    const session = charadesStore.getState().session!
    const devices = controller({ motion: 'calibrating-neutral', wake: true, landscape: true })
    const view = render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'calibrating-neutral', wake: true, landscape: true }} onExit={vi.fn()} />)

    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'face-down-card')
    expect(screen.getByRole('main')).toHaveAttribute('data-state', 'idle')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })
    expect(screen.getByRole('main')).toHaveAttribute('data-state', 'calibrating')
    expect(screen.getByText('Hold the phone neutral on your forehead')).toBeInTheDocument()
    expect(screen.queryByText('3')).not.toBeInTheDocument()

    view.rerender(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'calibrating-correct', wake: true, landscape: true }} onExit={vi.fn()} />)
    expect(screen.getByText('Tilt the phone face up for Correct')).toBeInTheDocument()
    view.rerender(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'returning-neutral', wake: true, landscape: true }} onExit={vi.fn()} />)
    expect(screen.getByText('Return the phone to neutral')).toBeInTheDocument()
    view.rerender(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'armed', wake: true, landscape: true }} onExit={vi.fn()} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(screen.getByRole('main')).toHaveAttribute('data-state', 'countdown')
    expect(screen.getByRole('status')).toHaveAttribute('data-surface', 'countdown-tile')
    expect(screen.getByText('3')).toBeInTheDocument()

    await finishCountdown()
    expect(devices.beginGameplay).toHaveBeenCalledTimes(1)
    expect(charadesStore.getState().session?.phase).toBe('ACTIVE')
  })

  it('does not treat the pre-start off status as a tap-only result while motion starts calibrating', async () => {
    const session = charadesStore.getState().session!
    const devices = controller({ motion: 'calibrating-neutral', wake: true, landscape: true })
    render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'off', wake: false, landscape: false }} onExit={vi.fn()} />)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })

    expect(screen.queryByText('3')).not.toBeInTheDocument()
  })

  it('lets the player continue with taps when the motion stream stays silent', async () => {
    const session = charadesStore.getState().session!
    const devices = controller({ motion: 'calibrating-neutral', wake: true, landscape: true })
    render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'calibrating-neutral', wake: true, landscape: true }} onExit={vi.fn()} />)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })
    fireEvent.click(screen.getByRole('button', { name: 'Continue with taps' }))

    expect(devices.disableMotion).toHaveBeenCalledTimes(1)
    expect(screen.getByText('3')).toBeInTheDocument()
    await finishCountdown()
    expect(charadesStore.getState().session?.phase).toBe('ACTIVE')
  })

  it.each([true, false])('forwards a recovered session motion preference of %s', async (motionEnabled) => {
    const recovered = createCharadesSession({ ...settings, motionEnabled }, [
      { word: 'Adobo', category: 'food' }, { word: 'Balut', category: 'food' },
    ], () => 0.99)
    charadesStore.setState({ session: recovered })
    const session = charadesStore.getState().session!
    const devices = controller({ motion: 'off', wake: false, landscape: false })
    render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'off', wake: false, landscape: false }} onExit={vi.fn()} />)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })

    expect(devices.start).toHaveBeenCalledWith(expect.objectContaining({ motionEnabled }))
  })

  it('cancels the countdown and restarts it only after rotation recalibration re-arms', async () => {
    const session = charadesStore.getState().session!
    const devices = controller({ motion: 'calibrating-neutral', wake: true, landscape: true })
    const view = render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'calibrating-neutral', wake: true, landscape: true }} onExit={vi.fn()} />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })

    view.rerender(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'armed', wake: true, landscape: true }} onExit={vi.fn()} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(screen.getByText('3')).toBeInTheDocument()

    view.rerender(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'calibrating-neutral', wake: true, landscape: true }} onExit={vi.fn()} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(screen.queryByText('3')).not.toBeInTheDocument()
    expect(screen.getByText('Hold the phone neutral on your forehead')).toBeInTheDocument()

    view.rerender(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'armed', wake: true, landscape: true }} onExit={vi.fn()} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it.each(['off', 'denied', 'failed'] as const)('starts the countdown with tap fallback when motion is %s', async (motion) => {
    const session = charadesStore.getState().session!
    const devices = controller({ motion, wake: false, landscape: false })
    render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion, wake: false, landscape: false }} onExit={vi.fn()} />)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })
    expect(screen.getByText('3')).toBeInTheDocument()
    if (motion === 'denied' || motion === 'failed') {
      expect(screen.getByRole('main')).toHaveAttribute('data-state', 'unavailable')
      expect(screen.getByText(/Motion unavailable/)).toHaveAttribute('data-tone', 'warning')
    }
    await finishCountdown()
    expect(devices.beginGameplay).toHaveBeenCalledTimes(1)
    expect(charadesStore.getState().session?.phase).toBe('ACTIVE')
  })

  it('keeps the exit action visible and confirms leaving before the countdown', async () => {
    const session = charadesStore.getState().session!
    const devices = controller({ motion: 'off', wake: false, landscape: false })
    const onExit = vi.fn()
    render(<GetReadyScreen session={session} devices={devices} deviceStatus={{ motion: 'off', wake: false, landscape: false }} onExit={onExit} />)

    expect(screen.getByRole('button', { name: 'Abort game' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Abort game' }))
    const dialog = screen.getByRole('dialog', { name: 'Abort this game?' })
    fireEvent.click(dialog.querySelector('.button--danger') as HTMLButtonElement)
    expect(onExit).toHaveBeenCalledTimes(1)
  })
})
