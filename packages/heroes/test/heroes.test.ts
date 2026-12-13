import { describe, expect, it } from 'vitest';
import { getHero, HERO_IDS, HERO_ROLES, HEROES, heroName } from '../src';

describe('hero roster', () => {
  it('has unique ids', () => {
    expect(new Set(HERO_IDS).size).toBe(HERO_IDS.length);
  });

  it('uses lowercase kebab-case ids that are safe as file names', () => {
    for (const id of HERO_IDS) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('gives every hero a name and at least one known role', () => {
    for (const hero of HEROES) {
      expect(hero.name.trim()).not.toBe('');
      expect(hero.roles.length).toBeGreaterThan(0);
      for (const role of hero.roles) expect(HERO_ROLES).toContain(role);
    }
  });

  it('has enough heroes for a full 10-ban draft', () => {
    expect(HEROES.length).toBeGreaterThanOrEqual(20);
  });

  it('looks heroes up by id', () => {
    expect(getHero('change')?.name).toBe("Chang'e");
    expect(heroName('x-borg')).toBe('X.Borg');
    expect(heroName('unknown')).toBe('unknown');
  });
});
