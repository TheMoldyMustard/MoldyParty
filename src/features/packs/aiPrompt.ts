export type ImpostorHintDifficulty = 'easy' | 'normal' | 'hard'
export type AiPackGame = 'impostor' | 'charades'

export interface AiPackPromptOptions {
  game?: AiPackGame
  mode?: 'classic' | 'henyo' | 'one-word' | 'team-relay'
  impostorHintDifficulty?: ImpostorHintDifficulty
  itemCount?: number
}

export function normalizeAiPackItemCount(value: number | undefined, game: AiPackGame): number {
  if (value === undefined || !Number.isFinite(value)) return game === 'charades' ? 50 : 25
  return Math.min(100, Math.max(1, Math.round(value)))
}

export function buildAiPackPrompt(topic: string, options: AiPackPromptOptions = {}): string {
  const normalizedTopic = topic.trim() || '[YOUR TOPIC]'
  const game = options.game ?? 'impostor'
  const itemCount = normalizeAiPackItemCount(options.itemCount, game)
  if (game === 'charades') {
    const henyoRule = options.mode === 'henyo'
      ? '\nGenerate concrete nouns suitable for Pinoy Henyo. Every answer needs a useful category anchor.'
      : ''
    return `Create a MoldyParty Forehead Charades word pack about ${normalizedTopic}.

Return only valid JSON. Do not use markdown fences, comments, or explanatory text. Use exactly this shape:
{
  "packName": "${normalizedTopic}",
  "category": "Mixed",
  "items": [
    { "word": "Adobo", "category": "food", "vibes": ["casual", "pop-culture-local"] }
  ]
}

Generate exactly ${itemCount} unique items.${henyoRule}

CATEGORY RULES:
- Use exactly one category per item from: person, place, object, animal, food, pop-culture, other.
- Prefer concrete, recognizable words or short phrases that are fun to guess aloud.

VIBE RULES:
- Use one or more values from: casual, pop-culture-local, chaos-hard.
- Use pop-culture-local for Filipino culture, local references, or current entertainment.
- Use chaos-hard only for genuinely difficult or absurd answers.

Before returning JSON, silently verify that all ${itemCount} words are unique and every category and vibe uses only the allowed values.`
  }
  const difficulty = options.impostorHintDifficulty ?? 'normal'
  const difficultyRules: Record<ImpostorHintDifficulty, string> = {
    easy: `- Make every hint strongly related to the answer and immediately understandable to a fan of the topic.
- Prefer a familiar trait, activity, setting, object, or concept closely connected to the answer.
- The hints should help players participate confidently rather than make the answer difficult to recognize.`,
    normal: `- Make every hint an indirect but useful lateral association rather than a summary or definition.
- A hint must not describe the answer's genre, core mechanic, setting, visual style, platform, publisher, famous character, or defining feature.
- The hint should plausibly fit at least 3 different items in the pack, so it cannot identify one answer by itself.
- If a fan could confidently guess the word from the hint alone, replace the hint with something less obvious.`,
    hard: `- Make every hint a distant, ambiguous association that plausibly fits several answers in the pack.
- Avoid the answer's category, defining traits, signature setting, famous characters, and other obvious anchors.
- Prefer subtle thematic or emotional connections that reward discussion without uniquely identifying the answer.`,
  }
  const normalExamples = difficulty === 'normal'
    ? `
Bad hints for Minecraft: ["Blocks", "Sandbox", "Crafting", "Creeper", "Building"]
Better hints for Minecraft: ["Creation", "Patience", "Journey", "Discovery", "Night"]
`
    : ''
  return `Create a MoldyParty Impostor word pack about ${normalizedTopic}.

Return only valid JSON. Do not use markdown fences, comments, or explanatory text. Use exactly this shape:
{
  "packName": "${normalizedTopic}",
  "category": "Custom",
  "items": [
    { "word": "Example", "hints": ["Connection", "Memory", "Energy", "Journey", "Choice"] }
  ]
}

Generate ${itemCount} unique items. Each word should be recognizable to fans of the topic.

HINT RULES — follow all of them:
- Generate exactly 5 different hints for every word and put them in its "hints" array.
- Each hint must be exactly one word: no phrases, multi-word compounds, lists, or sentences.
${difficultyRules[difficulty]}
- Never use the answer, part of the answer, a synonym of the answer, or an unmistakable reference unique to it.
${normalExamples}

Before returning the JSON, silently check that every item has exactly 5 different hints, every hint is one word, and every hint matches the selected difficulty rules. Avoid duplicate answers, near-duplicates, and spoilers.`
}
