import { currentStep, usedHeroes, type DraftState } from '@mlbb/engine';
import { HERO_ROLES, HEROES, type HeroRole } from '@mlbb/heroes';
import { useMemo, useState, type KeyboardEvent } from 'react';

interface HeroGridProps {
  state: DraftState;
  busy: boolean;
  onSelect: (heroId: string) => void;
}

const ROLE_LABELS: Record<HeroRole, string> = {
  tank: 'Tank',
  fighter: 'Fighter',
  assassin: 'Assassin',
  mage: 'Mage',
  marksman: 'Marksman',
  support: 'Support',
};

export function HeroGrid({ state, busy, onSelect }: HeroGridProps) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<HeroRole | 'all'>('all');
  const step = currentStep(state);
  const used = useMemo(() => usedHeroes(state), [state]);
  const pool = useMemo(() => new Set(state.heroPool), [state.heroPool]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return HEROES.filter(
      (hero) =>
        pool.has(hero.id) &&
        (role === 'all' || hero.roles.includes(role)) &&
        (needle === '' || hero.name.toLowerCase().includes(needle)),
    );
  }, [query, role, pool]);

  const selectable = visible.filter((hero) => !used.has(hero.id));
  const action = step?.kind === 'ban' ? 'Ban' : 'Pick';

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const only = selectable[0];
    if (event.key === 'Enter' && selectable.length === 1 && only && !busy) {
      onSelect(only.id);
      setQuery('');
    }
  };

  return (
    <section className="hero-grid" aria-label="Heroes">
      <div className="hero-grid__toolbar">
        <input
          type="search"
          className="input"
          placeholder={step ? `Search a hero to ${action.toLowerCase()}…` : 'Search heroes…'}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Search heroes"
          autoFocus
        />
        <div className="chips" role="group" aria-label="Filter by role">
          <button type="button" className={`chip${role === 'all' ? ' chip--on' : ''}`} onClick={() => setRole('all')}>
            All
          </button>
          {HERO_ROLES.map((value) => (
            <button
              key={value}
              type="button"
              className={`chip${role === value ? ' chip--on' : ''}`}
              onClick={() => setRole(value)}
            >
              {ROLE_LABELS[value]}
            </button>
          ))}
        </div>
      </div>

      <ul className={`hero-grid__list hero-grid__list--${step?.kind ?? 'idle'}`}>
        {visible.map((hero) => {
          const taken = used.has(hero.id);
          return (
            <li key={hero.id}>
              <button
                type="button"
                className="hero"
                disabled={taken || busy || !step}
                onClick={() => onSelect(hero.id)}
                title={taken ? `${hero.name} is already banned or picked` : `${action} ${hero.name}`}
              >
                <span className="hero__avatar" aria-hidden="true">
                  {initials(hero.name)}
                </span>
                <span className="hero__name">{hero.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && <p className="muted">No heroes match that search.</p>}
    </section>
  );
}

function initials(name: string): string {
  const parts = name.split(/[\s.-]+/).filter(Boolean);
  const letters = parts.length > 1 ? (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '') : name.slice(0, 2);
  return letters.toUpperCase();
}
