export type ParsedCategoryBombLibrary =
  | { ok: true; libraryName: string; categories: Array<{ label: string; exampleAnswers: string[] }> }
  | { ok: false; error: string }

function normalizedStrings(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  const values = value.flatMap((item) => typeof item === 'string' && item.trim() ? [item.trim()] : [])
  return values.length === value.length ? values : null
}

export function parseCategoryBombLibraryJson(text: string): ParsedCategoryBombLibrary {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That is not valid JSON.' }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'The JSON must contain a category library object.' }
  }
  const record = parsed as Record<string, unknown>
  if (!Array.isArray(record.categories) || record.categories.length === 0) {
    return { ok: false, error: 'Add at least one category.' }
  }
  const categories: Array<{ label: string; exampleAnswers: string[] }> = []
  for (const [index, candidate] of record.categories.entries()) {
    if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
      return { ok: false, error: `Category ${index + 1} is invalid.` }
    }
    const category = candidate as Record<string, unknown>
    const label = typeof category.label === 'string' ? category.label.trim().replace(/\s+/g, ' ') : ''
    if (!label) return { ok: false, error: `Category ${index + 1} needs a label.` }
    if ([...label].length > 80) return { ok: false, error: `Category ${index + 1} must be 80 characters or fewer.` }
    const exampleAnswers = normalizedStrings(category.exampleAnswers)
    if (!exampleAnswers || exampleAnswers.length < 5) {
      return { ok: false, error: `Category ${index + 1} needs at least 5 example answers.` }
    }
    if (new Set(exampleAnswers.map((answer) => answer.toLocaleLowerCase())).size !== exampleAnswers.length) {
      return { ok: false, error: `Category ${index + 1} example answers must be unique.` }
    }
    categories.push({ label, exampleAnswers })
  }
  if (new Set(categories.map((category) => category.label.toLocaleLowerCase())).size !== categories.length) {
    return { ok: false, error: 'Category labels must be unique.' }
  }
  const libraryName = typeof record.libraryName === 'string' && record.libraryName.trim()
    ? record.libraryName.trim().replace(/\s+/g, ' ')
    : 'Imported Category Bomb Library'
  return { ok: true, libraryName, categories }
}
