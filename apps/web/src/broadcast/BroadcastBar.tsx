import {
  currentStep,
  teamTag,
  winRate,
  type DraftState,
  type DraftStep,
  type HeroId,
  type HeroStats,
  type Side,
  type TeamInfo,
} from '@mlbb/engine';
import { getHero, heroName } from '@mlbb/heroes';
import type { RefObject } from 'react';
import type { AssetManifest } from './assets';
import { BroadcastTimer } from './BroadcastTimer';

/**
 * The bar is drawn twice, in two stacked layers, so the 3D canvas can sit
 * between them: `back` holds panel backgrounds and pick-card artwork (under the
 * hero models), `front` holds all text, icons and logos (over the models).
 */
export type Layer = 'back' | 'front';

export const pickSlotKey = (side: Side, slot: number) => `${side}-${slot}`;

export interface BroadcastBarProps {
  state: DraftState;
  clockOffset: number;
  layer: Layer;
  assets: AssetManifest;
  stats: Record<HeroId, HeroStats>;
  /** Heroes the 3D layer is drawing; their 2D artwork is left out of the back layer. */
  modelHeroes?: ReadonlySet<HeroId>;
  /** Back layer only: ref for each pick card's artwork area, keyed by pickSlotKey. */
  visualRefs?: Record<string, RefObject<HTMLDivElement | null>>;
  /** Back layer only: ref for the whole bar, used for the 3D backdrop. */
  barRef?: RefObject<HTMLDivElement | null>;
}

export function BroadcastBar(props: BroadcastBarProps) {
  const { layer, barRef } = props;
  const step = currentStep(props.state);
  return (
    <div className={`bc bc--${layer}`} ref={layer === 'back' ? barRef : undefined}>
      <BanRow side="blue" step={step} {...props} />
      <MapBox {...props} />
      <BanRow side="red" step={step} {...props} />
      <PickRow side="blue" step={step} {...props} />
      <CenterPanel {...props} />
      <PickRow side="red" step={step} {...props} />
    </div>
  );
}

interface SideProps extends BroadcastBarProps {
  side: Side;
  step: DraftStep | null;
}

/** Coach box plus ban slots. Both sides fill from the outer edge toward the centre. */
function BanRow({ side, step, state, layer, assets }: SideProps) {
  const team = state.teams[side];
  const slots = state.bans[side].map((hero, slot) => {
    const played = state.log.some((entry) => entry.side === side && entry.kind === 'ban' && entry.slot === slot);
    const active = step?.side === side && step.kind === 'ban' && step.slot === slot;
    const portrait = hero ? assets.portraits[hero] : undefined;
    return (
      <div
        key={`ban-${slot}`}
        className={classes('bc-panel bc-ban', active && 'is-active', hero && 'is-locked', played && !hero && 'is-skipped')}
      >
        {layer === 'front' &&
          (hero ? (
            portrait ? (
              <img className="bc-ban__art" src={portrait} alt={heroName(hero)} />
            ) : (
              <span className="bc-ban__name">{heroName(hero)}</span>
            )
          ) : (
            <BanIcon />
          ))}
      </div>
    );
  });

  const coach = (
    <div key="coach" className="bc-panel bc-coach">
      {layer === 'front' && (
        <>
          <span className="bc-coach__name">{team.coach || teamTag(team)}</span>
          {team.coach && <span className="bc-coach__role">Coach</span>}
        </>
      )}
    </div>
  );

  return (
    <div className={`bc-bans bc-bans--${side}`}>
      {side === 'blue' ? [coach, ...slots] : [...slots.reverse(), coach]}
    </div>
  );
}

function PickRow({ side, step, state, layer, assets, stats, modelHeroes, visualRefs }: SideProps) {
  const team = state.teams[side];
  const showStats = state.history.length > 0;
  const cards = state.picks[side].map((hero, slot) => {
    const active = step?.side === side && step.kind === 'pick' && step.slot === slot;
    const key = pickSlotKey(side, slot);
    return (
      <PickCard
        key={key}
        hero={hero}
        active={active}
        team={team}
        player={team.players[slot] || `Player ${slot + 1}`}
        layer={layer}
        portrait={hero ? assets.portraits[hero] : undefined}
        drawnIn3d={hero !== null && (modelHeroes?.has(hero) ?? false)}
        stats={showStats && hero ? (stats[hero] ?? { picks: 0, bans: 0, wins: 0, decided: 0 }) : null}
        visualRef={visualRefs?.[key]}
      />
    );
  });
  return <div className={`bc-picks bc-picks--${side}`}>{side === 'blue' ? cards : cards.reverse()}</div>;
}

interface PickCardProps {
  hero: HeroId | null;
  active: boolean;
  team: TeamInfo;
  player: string;
  layer: Layer;
  portrait: string | undefined;
  drawnIn3d: boolean;
  stats: HeroStats | null;
  visualRef: RefObject<HTMLDivElement | null> | undefined;
}

function PickCard({ hero, active, team, player, layer, portrait, drawnIn3d, stats, visualRef }: PickCardProps) {
  const className = classes('bc-panel bc-pick', active && 'is-active', hero && 'is-locked');

  if (layer === 'back') {
    return (
      <div className={className}>
        <div className="bc-pick__visual" ref={visualRef}>
          {hero ? !drawnIn3d && <HeroArt heroId={hero} portrait={portrait} /> : <TeamMark team={team} />}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="bc-pick__hero">{hero ? heroName(hero) : ''}</div>
      <div className="bc-pick__body">
        {hero && (
          <div className="bc-pick__info" key={hero}>
            {stats ? <StatsList stats={stats} /> : <p className="bc-pick__roles">{roleText(hero)}</p>}
          </div>
        )}
        {/* Keyed by hero so the lock-in flash replays for every new pick. */}
        {hero && <div className="bc-pick__flash" key={`flash-${hero}`} aria-hidden="true" />}
      </div>
      <div className="bc-pick__player">{player}</div>
    </div>
  );
}

function StatsList({ stats }: { stats: HeroStats }) {
  const rate = winRate(stats);
  return (
    <dl className="bc-stats">
      <div>
        <dt>Pick</dt>
        <dd>{stats.picks}x</dd>
      </div>
      <div>
        <dt>Ban</dt>
        <dd>{stats.bans}x</dd>
      </div>
      <div>
        <dt>Winrate</dt>
        <dd>{rate === null ? '–' : `${Math.round(rate * 100)}%`}</dd>
      </div>
    </dl>
  );
}

function HeroArt({ heroId, portrait }: { heroId: HeroId; portrait: string | undefined }) {
  if (portrait) return <img className="bc-art" src={portrait} alt="" />;
  return (
    <span className="bc-art bc-art--initials" aria-hidden="true">
      {initials(heroName(heroId))}
    </span>
  );
}

function TeamMark({ team }: { team: TeamInfo }) {
  if (team.logoUrl) return <img className="bc-mark bc-mark--logo" src={team.logoUrl} alt="" />;
  return <span className="bc-mark">{teamTag(team)}</span>;
}

function MapBox({ state, layer }: BroadcastBarProps) {
  return (
    <div className="bc-panel bc-map">
      {layer === 'front' && (
        <>
          <MapPinIcon />
          <span className="bc-map__name">{state.match.mapName || `Game ${state.gameNumber}`}</span>
        </>
      )}
    </div>
  );
}

function CenterPanel({ state, clockOffset, layer }: BroadcastBarProps) {
  if (layer === 'back') return <div className="bc-panel bc-center" />;
  const details = [state.match.matchLabel, `Game ${state.gameNumber}`].filter(Boolean).join(' · ');
  return (
    <div className="bc-panel bc-center">
      {state.match.title && <p className="bc-center__title">{state.match.title}</p>}
      <div className="bc-center__teams">
        <TeamBadge team={state.teams.blue} side="blue" />
        <div className="bc-center__match">
          {state.match.stage && <p className="bc-center__stage">{state.match.stage}</p>}
          <p className="bc-center__details">{details}</p>
        </div>
        <TeamBadge team={state.teams.red} side="red" />
      </div>
      <BroadcastTimer state={state} clockOffset={clockOffset} />
    </div>
  );
}

function TeamBadge({ team, side }: { team: TeamInfo; side: Side }) {
  return (
    <div className={`bc-badge bc-badge--${side}`}>
      {team.logoUrl ? <img className="bc-badge__logo" src={team.logoUrl} alt="" /> : null}
      <span className="bc-badge__tag">{teamTag(team)}</span>
    </div>
  );
}

function BanIcon() {
  return (
    <svg className="bc-ban__icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg className="bc-map__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"
        fill="currentColor"
      />
    </svg>
  );
}

function roleText(heroId: HeroId): string {
  const hero = getHero(heroId);
  if (!hero) return '';
  return hero.roles.map((role) => role.charAt(0).toUpperCase() + role.slice(1)).join(' · ');
}

function initials(name: string): string {
  const parts = name.split(/[\s.-]+/).filter(Boolean);
  const letters = parts.length > 1 ? (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '') : name.slice(0, 2);
  return letters.toUpperCase();
}

function classes(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(' ');
}
