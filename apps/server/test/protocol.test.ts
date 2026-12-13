import { describe, expect, it } from 'vitest';
import { parseClientMessage } from '../src/protocol';

describe('parseClientMessage', () => {
  it('accepts a viewer join and an admin join', () => {
    expect(parseClientMessage('{"type":"join","roomId":"ABC234"}')).toEqual({
      ok: true,
      message: { type: 'join', roomId: 'ABC234', adminKey: undefined },
    });
    const admin = parseClientMessage('{"type":"join","roomId":"ABC234","adminKey":"secret"}');
    expect(admin).toMatchObject({ ok: true, message: { adminKey: 'secret' } });
  });

  it('accepts every draft command shape', () => {
    const commands = [
      { type: 'configure', config: { banFormat: 6, turnSeconds: 30 }, teams: { blue: { name: 'ONIC' } } },
      {
        type: 'configure',
        teams: { red: { tag: 'VGR', coach: 'Naga', logoUrl: 'https://example.com/vgr.png', players: ['a', 'b', 'c', 'd', 'e'] } },
        match: { title: 'MPL', stage: 'Grand Finals', matchLabel: 'Match 10', mapName: 'Golden Turret' },
      },
      { type: 'start' },
      { type: 'select', heroId: 'fanny' },
      { type: 'timeout' },
      { type: 'undo' },
      { type: 'pause' },
      { type: 'resume' },
      { type: 'swap', side: 'red', from: 0, to: 4 },
      { type: 'finish' },
      { type: 'reset' },
      { type: 'swapSides' },
      { type: 'nextGame', winner: 'blue' },
      { type: 'nextGame', winner: null },
      { type: 'newSeries' },
    ];
    for (const command of commands) {
      const result = parseClientMessage(JSON.stringify({ type: 'command', requestId: 'r1', command }));
      expect(result, JSON.stringify(command)).toMatchObject({ ok: true });
    }
  });

  it('rejects malformed JSON, unknown commands and unexpected fields', () => {
    expect(parseClientMessage('not json')).toMatchObject({ ok: false });
    expect(
      parseClientMessage('{"type":"command","requestId":"r1","command":{"type":"explode"}}'),
    ).toMatchObject({ ok: false });
    expect(
      parseClientMessage('{"type":"command","requestId":"r1","command":{"type":"start","extra":1}}'),
    ).toMatchObject({ ok: false });
    expect(
      parseClientMessage('{"type":"command","requestId":"r1","command":{"type":"configure","config":{"banFormat":8}}}'),
    ).toMatchObject({ ok: false });
  });
});
