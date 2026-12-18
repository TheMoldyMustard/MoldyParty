export interface CategoryBombPrompt {
  id: string
  label: string
}

export interface CategoryBombCategory extends CategoryBombPrompt {
  source: 'builtIn' | 'custom'
  enabled: boolean
  exampleAnswers?: string[]
  createdAt?: string
  updatedAt?: string
}

export const categoryBombPrompts: CategoryBombPrompt[] = [
  { id: 'animals', label: 'Animals' },
  { id: 'countries', label: 'Countries' },
  { id: 'foods', label: 'Foods' },
  { id: 'movie-titles', label: 'Movie titles' },
  { id: 'kitchen-things', label: 'Things in a kitchen' },
  { id: 'sports', label: 'Sports' },
  { id: 'school-subjects', label: 'School subjects' },
  { id: 'musical-instruments', label: 'Musical instruments' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'cities', label: 'Cities' },
  { id: 'fruits', label: 'Fruits' },
  { id: 'things-that-are-red', label: 'Things that are red' },
  { id: 'things-at-the-beach', label: 'Things at the beach' },
  { id: 'video-games', label: 'Video games' },
  { id: 'brands', label: 'Brands' },
  { id: 'fictional-characters', label: 'Fictional characters' },
  { id: 'things-with-wheels', label: 'Things with wheels' },
  { id: 'things-in-a-bag', label: 'Things found in a bag' },
  { id: 'verbs', label: 'Action words' },
  { id: 'things-that-fly', label: 'Things that fly' },
]

export const builtInCategoryBombCategories: CategoryBombCategory[] = categoryBombPrompts.map((prompt) => ({
  ...prompt,
  source: 'builtIn',
  enabled: true,
}))
