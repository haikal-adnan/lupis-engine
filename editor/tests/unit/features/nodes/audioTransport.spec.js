import { describe, it, expect, vi } from 'vitest';
import Game from '@core/Core/Game.js';
import AudioSystem from '@core/System/AudioSystem.js';
import { BlueprintSystem } from '@nodes/library/blueprints/BlueprintSystem.js';
import { validateCodePanelContract } from '@nodes/nodes.js';

function createTimedAudioSystem() {
  const game = new Game();
  const audioSystem = new AudioSystem(game);
  const startCalls = [];
  let fakeTime = 10.0;

  Object.defineProperty(audioSystem.context, 'currentTime', {
    get: () => fakeTime,
    configurable: true
  });

  audioSystem.context.createBufferSource = () => {
    const src = {
      buffer: null,
      playbackRate: { value: 1.0 },
      loop: false,
      onended: null,
      connect: vi.fn(),
      start: vi.fn((when, offset) => {
        startCalls.push({ when, offset });
      }),
      stop: vi.fn(() => {
        if (typeof src.onended === 'function') src.onended();
      })
    };
    return src;
  };

  return {
    game,
    audioSystem,
    startCalls,
    setTime: (t) => { fakeTime = t; }
  };
}

describe('Audio Playback Clock & Transport', () => {
  it('tracks playback position, duration, and hardware currentTime (including loop & pitch)', () => {
    const { audioSystem, setTime } = createTimedAudioSystem();
    const buffer = { duration: 10 };

    const id = audioSystem.playSound(buffer, { audioType: 'background', loop: true, pitch: 2 });
    expect(audioSystem.getCurrentTime()).toBe(10);
    expect(audioSystem.getDuration(id)).toBe(10);
    expect(audioSystem.getPlaybackPosition(id)).toBeCloseTo(0, 4);

    setTime(13); // 3s * 2x pitch = 6s
    expect(audioSystem.getPlaybackPosition(id)).toBeCloseTo(6, 4);

    setTime(16); // 6s * 2x pitch = 12s -> loop mod 10 = 2s
    expect(audioSystem.getPlaybackPosition(id)).toBeCloseTo(2, 4);
  });

  it('pauses and resumes without losing or jumping playback position', () => {
    const { game, audioSystem, startCalls, setTime } = createTimedAudioSystem();
    const buffer = { duration: 60 };
    game.world.audios = { bgm: buffer };
    const entity = {
      id: 'bgm_ent',
      components: { Audio: { assetId: 'bgm', audioType: 'background', volume: 80 } }
    };

    const nodeId = audioSystem.play(entity);
    setTime(14.5); // 4.5s played
    expect(audioSystem.pause('bgm_ent')).toBe(true);
    expect(audioSystem.activeNodes.size).toBe(0);
    expect(audioSystem.pausedNodes.size).toBe(1);

    // Wait 30s while paused -> position must remain 4.5s
    setTime(44.5);
    expect(audioSystem.getPlaybackPosition('bgm_ent')).toBeCloseTo(4.5, 4);

    const resumedId = audioSystem.resume('bgm_ent');
    expect(resumedId).toBe(nodeId);
    expect(startCalls[startCalls.length - 1]).toEqual({ when: 44.5, offset: 4.5 });

    setTime(46.0); // +1.5s -> 6.0s
    expect(audioSystem.getPlaybackPosition('bgm_ent')).toBeCloseTo(6.0, 4);
  });

  it('supports seek while playing and while paused, plus playAt and stop by nodeId', () => {
    const { audioSystem, startCalls, setTime } = createTimedAudioSystem();
    const buffer = { duration: 30 };

    const id = audioSystem.playAt(buffer, 12.0, { audioType: 'background', offset: 2.0 });
    expect(startCalls[0]).toEqual({ when: 12.0, offset: 2.0 });
    setTime(15.0);
    expect(audioSystem.getPlaybackPosition(id)).toBeCloseTo(5.0, 4);

    // Seek while active
    expect(audioSystem.seek(id, 20.5)).toBe(true);
    expect(startCalls[1]).toEqual({ when: 15.0, offset: 20.5 });
    expect(audioSystem.getPlaybackPosition(id)).toBeCloseTo(20.5, 4);

    // Seek while paused
    audioSystem.pause(id);
    expect(audioSystem.seek(id, 100)).toBe(true); // clamped to duration 30
    expect(audioSystem.getPlaybackPosition(id)).toBe(30);

    // Stop by nodeId clears paused entry
    audioSystem.stop(id);
    expect(audioSystem.pausedNodes.size).toBe(0);
    expect(audioSystem.activeNodes.size).toBe(0);
  });

  it('exposes transport methods on context.audio and keeps existing entity Audio when options is empty object', () => {
    const { game, audioSystem, setTime } = createTimedAudioSystem();
    game.audioSystem = audioSystem;
    game.world.audios = { song: { duration: 25 } };
    const ent = {
      id: 'song_ent',
      scriptId: 'song_ent',
      components: { Audio: { assetId: 'song', audioType: 'background' } }
    };
    game.entitySystem = { getEntity: (id) => (id === 'song_ent' ? ent : null) };

    const runner = { owner: ent, _isScriptActive: () => true, _registeredEvents: [] };
    const ctx = game.contextSystem.createExecutionContext(runner, { id: 'n1' });

    const played = ctx.audio.play('self', {});
    expect(played).toBeTruthy();
    setTime(13.25);
    expect(ctx.audio.getPlaybackPosition('self')).toBeCloseTo(3.25, 4);
    expect(ctx.audio.getDuration('self')).toBe(25);
    expect(ctx.audio.pause('self')).toBe(true);
    expect(ctx.audio.seek('self', 8)).toBe(true);
    expect(ctx.audio.getPlaybackPosition('self')).toBe(8);
    expect(ctx.audio.resume('self')).toBe(played);
  });

  it('defines pauseAudio, resumeAudio, seekAudio, and getAudioPosition passing codePanelContract', () => {
    const types = ['pauseAudio', 'resumeAudio', 'seekAudio', 'getAudioPosition'];
    for (const type of types) {
      const def = BlueprintSystem.items.find((i) => i.type === type);
      expect(def, `${type} should exist in BlueprintSystem`).toBeDefined();
      const validation = validateCodePanelContract(def.defaultData.data.code, {
        node: { inputs: def.defaultData.inputs, outputs: def.defaultData.outputs }
      });
      expect(validation.isValid, `${type}: ${validation.issues.join(', ')}`).toBe(true);
    }
  });
});
