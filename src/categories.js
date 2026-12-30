// Gallery categories, in order: actions with a character first, then effects.
export const CATEGORIES = [
  { id: 'movement', name: 'Movement', cast: true }, { id: 'melee', name: 'Melee', cast: true },
  { id: 'ranged', name: 'Ranged', cast: true }, { id: 'magic', name: 'Magic', cast: true },
  { id: 'reactions', name: 'Reactions', cast: true }, { id: 'emotes', name: 'Emotes', cast: true },
  { id: 'daily', name: 'Daily life', cast: true }, { id: 'bosses', name: 'Bosses', cast: true },
  { id: 'fire', name: 'Fire & smoke' }, { id: 'explosions', name: 'Explosions' }, { id: 'water', name: 'Water & ice' },
  { id: 'electric', name: 'Electric' }, { id: 'nature', name: 'Nature & weather' }, { id: 'light', name: 'Light & aura' },
  { id: 'rewards', name: 'UI & rewards' }, { id: 'transitions', name: 'Transitions' }, { id: 'particles', name: 'Particles & dust' },
]
export const categoryOf = id => id.split('/')[0]
