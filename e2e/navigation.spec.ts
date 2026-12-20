import { expect, test } from '@playwright/test'

test('deep links and unknown URLs render through the app shell', async ({ page }) => {
  await page.goto('/roulette')
  await expect(page).toHaveURL(/\/roulette$/)
  await expect(page.getByRole('heading', { name: 'Name Roulette' })).toBeVisible()
  await expect(page).toHaveTitle('Name Roulette · MoldyParty')

  await page.goto('/missing-page')
  await expect(page).toHaveURL(/\/missing-page$/)
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Return to MoldyParty' })).toBeVisible()
})

for (const [path, heading] of [
  ['/impostor/sessions', 'Impostor sessions'],
  ['/charades/sessions', 'Forehead Charades sessions'],
  ['/category-bomb/sessions', 'Category Bomb sessions'],
] as const) {
  test(`loads the stable session route ${path} directly`, async ({ page }) => {
    await page.goto(path)

    await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}$`))
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  })
}

test('direct navigation focuses the route heading without a selection-like outline', async ({ page }) => {
  await page.goto('/impostor/sessions')

  const heading = page.getByRole('heading', { name: 'Impostor sessions' })
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAttribute('data-route-focus-target', '')
  await expect(heading).toHaveCSS('outline-style', 'none')
})

test('in-app navigation participates in browser Back and Forward history', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open Impostor' }).click()
  await expect(page).toHaveURL(/\/impostor\/sessions$/)
  await expect(page.getByRole('heading', { name: 'Impostor sessions' })).toBeVisible()

  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'MoldyParty' })).toBeVisible()

  await page.goForward()
  await expect(page).toHaveURL(/\/impostor\/sessions$/)
  await expect(page.getByRole('heading', { name: 'Impostor sessions' })).toBeVisible()
})

test('a guarded setup URL recovers to the owning session manager', async ({ page }) => {
  await page.goto('/charades/setup')

  await expect(page).toHaveURL(/\/charades\/sessions$/)
  await expect(page.getByRole('heading', { name: 'Forehead Charades sessions' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Create or continue a session before opening setup')
})

test('browser Back cannot silently leave or reset a live game', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open Category Bomb' }).click()
  await page.getByRole('button', { name: 'Create new session' }).click()
  await page.getByLabel('Session name').fill('History Guard')
  await page.getByRole('button', { name: 'Set up session' }).click()
  for (const [index, name] of ['Alex', 'Blair', 'Casey'].entries()) {
    await page.getByLabel(`Player ${index + 1} name`).fill(name)
  }
  await page.getByRole('checkbox', { name: /Sound/ }).uncheck()
  await page.getByRole('checkbox', { name: /Haptics/ }).uncheck()
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await page.getByRole('button', { name: 'Arm bomb' }).click()
  await expect(page).toHaveURL(/\/category-bomb\/play$/)
  await expect(page.getByRole('button', { name: /Accept .* answer and pass/ })).toBeVisible()

  await page.goBack()

  await expect(page).toHaveURL(/\/category-bomb\/play$/)
  await expect(page.getByRole('button', { name: /Accept .* answer and pass/ })).toBeVisible()
})
