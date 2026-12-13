export type HeroRole = 'tank' | 'fighter' | 'assassin' | 'mage' | 'marksman' | 'support';

export const HERO_ROLES: readonly HeroRole[] = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];

export interface Hero {
  /** Stable id used in drafts and for asset file names (models/<id>.glb). */
  id: string;
  name: string;
  /** Primary role first. */
  roles: HeroRole[];
}

const T: HeroRole = 'tank';
const F: HeroRole = 'fighter';
const A: HeroRole = 'assassin';
const M: HeroRole = 'mage';
const MM: HeroRole = 'marksman';
const S: HeroRole = 'support';

/**
 * The hero roster in release order. New heroes are added at the end.
 * Check it against the in-game roster after each patch.
 */
export const HEROES: readonly Hero[] = [
  { id: 'miya', name: 'Miya', roles: [MM] },
  { id: 'balmond', name: 'Balmond', roles: [F] },
  { id: 'saber', name: 'Saber', roles: [A] },
  { id: 'alice', name: 'Alice', roles: [M, T] },
  { id: 'nana', name: 'Nana', roles: [M, S] },
  { id: 'tigreal', name: 'Tigreal', roles: [T] },
  { id: 'alucard', name: 'Alucard', roles: [F, A] },
  { id: 'karina', name: 'Karina', roles: [A, M] },
  { id: 'akai', name: 'Akai', roles: [T] },
  { id: 'franco', name: 'Franco', roles: [T] },
  { id: 'bane', name: 'Bane', roles: [F, M] },
  { id: 'bruno', name: 'Bruno', roles: [MM] },
  { id: 'clint', name: 'Clint', roles: [MM] },
  { id: 'rafaela', name: 'Rafaela', roles: [S] },
  { id: 'eudora', name: 'Eudora', roles: [M] },
  { id: 'zilong', name: 'Zilong', roles: [F, A] },
  { id: 'fanny', name: 'Fanny', roles: [A] },
  { id: 'layla', name: 'Layla', roles: [MM] },
  { id: 'minotaur', name: 'Minotaur', roles: [T, S] },
  { id: 'lolita', name: 'Lolita', roles: [T, S] },
  { id: 'hayabusa', name: 'Hayabusa', roles: [A] },
  { id: 'freya', name: 'Freya', roles: [F] },
  { id: 'gord', name: 'Gord', roles: [M] },
  { id: 'natalia', name: 'Natalia', roles: [A] },
  { id: 'kagura', name: 'Kagura', roles: [M] },
  { id: 'chou', name: 'Chou', roles: [F] },
  { id: 'sun', name: 'Sun', roles: [F] },
  { id: 'alpha', name: 'Alpha', roles: [F] },
  { id: 'ruby', name: 'Ruby', roles: [F, T] },
  { id: 'yi-sun-shin', name: 'Yi Sun-shin', roles: [MM, A] },
  { id: 'moskov', name: 'Moskov', roles: [MM] },
  { id: 'johnson', name: 'Johnson', roles: [T] },
  { id: 'cyclops', name: 'Cyclops', roles: [M] },
  { id: 'estes', name: 'Estes', roles: [S] },
  { id: 'hilda', name: 'Hilda', roles: [F, T] },
  { id: 'aurora', name: 'Aurora', roles: [M] },
  { id: 'lapu-lapu', name: 'Lapu-Lapu', roles: [F] },
  { id: 'vexana', name: 'Vexana', roles: [M] },
  { id: 'roger', name: 'Roger', roles: [F, MM] },
  { id: 'karrie', name: 'Karrie', roles: [MM] },
  { id: 'gatotkaca', name: 'Gatotkaca', roles: [T, F] },
  { id: 'harley', name: 'Harley', roles: [A, M] },
  { id: 'irithel', name: 'Irithel', roles: [MM] },
  { id: 'grock', name: 'Grock', roles: [T] },
  { id: 'argus', name: 'Argus', roles: [F] },
  { id: 'odette', name: 'Odette', roles: [M] },
  { id: 'lancelot', name: 'Lancelot', roles: [A] },
  { id: 'diggie', name: 'Diggie', roles: [S] },
  { id: 'hylos', name: 'Hylos', roles: [T] },
  { id: 'zhask', name: 'Zhask', roles: [M] },
  { id: 'helcurt', name: 'Helcurt', roles: [A] },
  { id: 'pharsa', name: 'Pharsa', roles: [M] },
  { id: 'lesley', name: 'Lesley', roles: [MM, A] },
  { id: 'jawhead', name: 'Jawhead', roles: [F] },
  { id: 'angela', name: 'Angela', roles: [S] },
  { id: 'gusion', name: 'Gusion', roles: [A, M] },
  { id: 'valir', name: 'Valir', roles: [M] },
  { id: 'martis', name: 'Martis', roles: [F] },
  { id: 'uranus', name: 'Uranus', roles: [T] },
  { id: 'hanabi', name: 'Hanabi', roles: [MM] },
  { id: 'change', name: "Chang'e", roles: [M] },
  { id: 'kaja', name: 'Kaja', roles: [S, F] },
  { id: 'selena', name: 'Selena', roles: [A, M] },
  { id: 'aldous', name: 'Aldous', roles: [F] },
  { id: 'claude', name: 'Claude', roles: [MM] },
  { id: 'vale', name: 'Vale', roles: [M] },
  { id: 'leomord', name: 'Leomord', roles: [F] },
  { id: 'lunox', name: 'Lunox', roles: [M] },
  { id: 'hanzo', name: 'Hanzo', roles: [A] },
  { id: 'belerick', name: 'Belerick', roles: [T] },
  { id: 'kimmy', name: 'Kimmy', roles: [MM, M] },
  { id: 'thamuz', name: 'Thamuz', roles: [F] },
  { id: 'harith', name: 'Harith', roles: [M] },
  { id: 'minsitthar', name: 'Minsitthar', roles: [F] },
  { id: 'kadita', name: 'Kadita', roles: [M, A] },
  { id: 'faramis', name: 'Faramis', roles: [S, M] },
  { id: 'badang', name: 'Badang', roles: [F] },
  { id: 'khufra', name: 'Khufra', roles: [T] },
  { id: 'granger', name: 'Granger', roles: [MM] },
  { id: 'guinevere', name: 'Guinevere', roles: [F, M] },
  { id: 'esmeralda', name: 'Esmeralda', roles: [M, T] },
  { id: 'terizla', name: 'Terizla', roles: [F] },
  { id: 'x-borg', name: 'X.Borg', roles: [F] },
  { id: 'ling', name: 'Ling', roles: [A] },
  { id: 'dyrroth', name: 'Dyrroth', roles: [F] },
  { id: 'lylia', name: 'Lylia', roles: [M] },
  { id: 'baxia', name: 'Baxia', roles: [T] },
  { id: 'masha', name: 'Masha', roles: [F, T] },
  { id: 'wanwan', name: 'Wanwan', roles: [MM] },
  { id: 'silvanna', name: 'Silvanna', roles: [F] },
  { id: 'cecilion', name: 'Cecilion', roles: [M] },
  { id: 'carmilla', name: 'Carmilla', roles: [S, T] },
  { id: 'atlas', name: 'Atlas', roles: [T] },
  { id: 'popol-and-kupa', name: 'Popol and Kupa', roles: [MM] },
  { id: 'yu-zhong', name: 'Yu Zhong', roles: [F] },
  { id: 'luo-yi', name: 'Luo Yi', roles: [M] },
  { id: 'benedetta', name: 'Benedetta', roles: [A, F] },
  { id: 'khaleed', name: 'Khaleed', roles: [F] },
  { id: 'barats', name: 'Barats', roles: [T, F] },
  { id: 'brody', name: 'Brody', roles: [MM] },
  { id: 'yve', name: 'Yve', roles: [M] },
  { id: 'mathilda', name: 'Mathilda', roles: [S, A] },
  { id: 'paquito', name: 'Paquito', roles: [F] },
  { id: 'gloo', name: 'Gloo', roles: [T] },
  { id: 'beatrix', name: 'Beatrix', roles: [MM] },
  { id: 'phoveus', name: 'Phoveus', roles: [F] },
  { id: 'natan', name: 'Natan', roles: [MM] },
  { id: 'aulus', name: 'Aulus', roles: [F] },
  { id: 'aamon', name: 'Aamon', roles: [A] },
  { id: 'valentina', name: 'Valentina', roles: [M] },
  { id: 'edith', name: 'Edith', roles: [T, MM] },
  { id: 'floryn', name: 'Floryn', roles: [S] },
  { id: 'yin', name: 'Yin', roles: [F, A] },
  { id: 'melissa', name: 'Melissa', roles: [MM] },
  { id: 'xavier', name: 'Xavier', roles: [M] },
  { id: 'julian', name: 'Julian', roles: [F, M] },
  { id: 'fredrinn', name: 'Fredrinn', roles: [T, F] },
  { id: 'joy', name: 'Joy', roles: [A] },
  { id: 'novaria', name: 'Novaria', roles: [M] },
  { id: 'arlott', name: 'Arlott', roles: [F, A] },
  { id: 'ixia', name: 'Ixia', roles: [MM] },
  { id: 'nolan', name: 'Nolan', roles: [A] },
  { id: 'cici', name: 'Cici', roles: [F] },
  { id: 'chip', name: 'Chip', roles: [S, T] },
  { id: 'zhuxin', name: 'Zhuxin', roles: [M] },
  { id: 'suyou', name: 'Suyou', roles: [A, F] },
  { id: 'lukas', name: 'Lukas', roles: [F, T] },
  { id: 'kalea', name: 'Kalea', roles: [S, F] },
  { id: 'zetian', name: 'Zetian', roles: [M] },
  { id: 'obsidia', name: 'Obsidia', roles: [MM] },
  { id: 'sora', name: 'Sora', roles: [F] },
  { id: 'marcel', name: 'Marcel', roles: [T, S] },
];

export const HERO_IDS: readonly string[] = HEROES.map((hero) => hero.id);

const BY_ID = new Map(HEROES.map((hero) => [hero.id, hero]));

export function getHero(id: string): Hero | undefined {
  return BY_ID.get(id);
}

export function heroName(id: string): string {
  return BY_ID.get(id)?.name ?? id;
}
