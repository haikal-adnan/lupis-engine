export default class AudioSystem {
    constructor(game) {
        this.game = game;
        
        const AudioContextClass = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
        if (AudioContextClass) {
            this.context = new AudioContextClass();
        } else {
            this.context = this._createFallbackContext();
        }
        
        this.masterGain = this.context.createGain();
        this.masterGain.connect(this.context.destination);

        this.backgroundGain = this.context.createGain();
        this.backgroundGain.connect(this.masterGain);

        this.sfxGain = this.context.createGain();
        this.sfxGain.connect(this.masterGain);

        this.voiceGain = this.context.createGain();
        this.voiceGain.connect(this.masterGain);

        this.buses = {
            master: { gain: this.masterGain, volume: 100, isMute: false },
            background: { gain: this.backgroundGain, volume: 100, isMute: false },
            sfx: { gain: this.sfxGain, volume: 100, isMute: false },
            voice: { gain: this.voiceGain, volume: 100, isMute: false }
        };

        this.activeNodes = new Map();
        this.pausedNodes = new Map();
        this.pendingAutoplayAudio = [];
        this.isUnlocked = this.context.state === 'running';

        this._canvas = null;
        this._unlockHandler = null;
        this._unlockTarget = null;

        if (this.context && 'onstatechange' in this.context) {
            this.context.onstatechange = () => {
                if (this.context.state === 'running') {
                    this.isUnlocked = true;
                    this._detachUnlockListeners();
                    this._flushPendingAutoplay();
                } else if (this._needsUnlock()) {
                    this.isUnlocked = false;
                    this._attachUnlockListenersIfNeeded();
                }
            };
        }
    }

    destroy() {
        this._detachUnlockListeners();
        this.stopAll();
        if (this.context && 'onstatechange' in this.context) {
            this.context.onstatechange = null;
        }
    }

    _needsUnlock() {
        return this.context.state === 'suspended' || this.context.state === 'interrupted';
    }

    _createFallbackContext() {
        const createDummyGain = () => {
            const gainObj = {
                value: 1.0,
                setValueAtTime(val) { this.value = val; },
                linearRampToValueAtTime(val) { this.value = val; }
            };
            return {
                gain: gainObj,
                connect() {}
            };
        };

        return {
            state: 'running',
            currentTime: 0,
            destination: {},
            createGain: createDummyGain,
            createBufferSource: () => ({
                buffer: null,
                playbackRate: { value: 1.0 },
                loop: false,
                connect() {},
                start() {},
                stop() {}
            }),
            createPanner: () => ({
                panningModel: 'HRTF',
                distanceModel: 'inverse',
                refDistance: 100,
                maxDistance: 1000,
                rolloffFactor: 1,
                positionX: { value: 0 },
                positionY: { value: 0 },
                positionZ: { value: 0 },
                connect() {}
            }),
            listener: {
                positionX: { value: 0 },
                positionY: { value: 0 },
                positionZ: { value: 0 }
            },
            resume: async () => {}
        };
    }

    getBusGainNode(type) {
        if (type === 'background') return this.backgroundGain;
        if (type === 'voice') return this.voiceGain;
        if (type === 'master') return this.masterGain;
        return this.sfxGain;
    }

    setVolume(type, volume) {
        const bus = this.buses[type];
        if (!bus) {
            console.warn(`[AudioSystem] Unknown audio bus '${type}'`);
            return;
        }
        const safeVol = Math.max(0, Math.min(100, Number(volume)));
        bus.volume = safeVol;
        if (!bus.isMute) {
            bus.gain.gain.value = safeVol / 100;
        }
    }

    getVolume(type) {
        const bus = this.buses[type];
        return bus ? bus.volume : 100;
    }

    setMute(type, isMute) {
        const bus = this.buses[type];
        if (!bus) return;
        bus.isMute = Boolean(isMute);
        bus.gain.gain.value = bus.isMute ? 0 : (bus.volume / 100);
    }

    isMuted(type) {
        const bus = this.buses[type];
        return bus ? bus.isMute : false;
    }

    applyDefaults(audioSettings) {
        if (!audioSettings || typeof audioSettings !== 'object') return;
        for (const busName of ['master', 'background', 'sfx', 'voice']) {
            const cfg = audioSettings[busName];
            if (!cfg || typeof cfg !== 'object') continue;
            if (cfg.volume !== undefined && !Number.isNaN(Number(cfg.volume))) {
                this.setVolume(busName, Number(cfg.volume));
            }
            if (cfg.isMute !== undefined) {
                this.setMute(busName, Boolean(cfg.isMute));
            }
        }
    }

    setMasterVolume(val) { this.setVolume('master', val); }
    getMasterVolume() { return this.getVolume('master'); }

    setBackgroundVolume(val) { this.setVolume('background', val); }
    getBackgroundVolume() { return this.getVolume('background'); }

    setSfxVolume(val) { this.setVolume('sfx', val); }
    getSfxVolume() { return this.getVolume('sfx'); }

    setVoiceVolume(val) { this.setVolume('voice', val); }
    getVoiceVolume() { return this.getVolume('voice'); }

    attachCanvas(canvas) {
        this._canvas = canvas;

        if (this.context.state === 'running') {
            this.isUnlocked = true;
        }
    }

    _attachUnlockListenersIfNeeded() {
        if (this.isUnlocked || this._unlockHandler) return;

        const target = this._canvas || (typeof window !== 'undefined' ? window : null);
        if (!target || typeof target.addEventListener !== 'function') return;

        this._unlockTarget = target;
        this._unlockHandler = async () => {
            await this.unlockAudio();
        };

        target.addEventListener('pointerdown', this._unlockHandler, { passive: true });
        target.addEventListener('touchstart', this._unlockHandler, { passive: true });
        target.addEventListener('touchend', this._unlockHandler, { passive: true });
        target.addEventListener('keydown', this._unlockHandler, { passive: true });
    }

    _detachUnlockListeners() {
        if (this._unlockTarget && this._unlockHandler) {
            this._unlockTarget.removeEventListener('pointerdown', this._unlockHandler);
            this._unlockTarget.removeEventListener('touchstart', this._unlockHandler);
            this._unlockTarget.removeEventListener('touchend', this._unlockHandler);
            this._unlockTarget.removeEventListener('keydown', this._unlockHandler);
            this._unlockHandler = null;
            this._unlockTarget = null;
        }
    }

    async unlockAudio() {
        try {
            if (this._needsUnlock()) {
                await this.context.resume();
            }

            if (this.context.state === 'running') {
                this.isUnlocked = true;
                
                this._detachUnlockListeners();

                this._flushPendingAutoplay();
            }
        } catch (err) {
            console.error("[AudioSystem] Failed to resume AudioContext:", err);
        }
    }

    _flushPendingAutoplay() {
        while (this.pendingAutoplayAudio.length > 0) {
            const item = this.pendingAutoplayAudio.shift();
            if (item.isDirectSound) {
                this.playSound(item.assetIdOrBuffer, item.options);
            } else {
                this.play(item.entity, item.audioData);
            }
        }
    }

    _requestLazyAudio(assetId, replayFn) {
        const loader = this.game?.assetLoader;
        const world = this.game?.world;
        if (!loader?.ensureAudioLoaded || !world || !assetId) return false;
        if (typeof loader.hasPendingAudio === 'function' && !loader.hasPendingAudio(assetId)) {
            return false;
        }
        loader.ensureAudioLoaded(world, assetId)
            .then((buffer) => {
                if (buffer) replayFn();
            })
            .catch(() => {});
        return true;
    }

    // Plays audio based on entity Audio component data or explicit override configuration
    play(entity, overrideAudioData = null) {
        if (this._needsUnlock()) {
            this.context.resume().then(() => {
                if (this.context.state === 'running') {
                    this.isUnlocked = true;
                }
            }).catch(() => {});
        }

        const baseAudio = entity?.components?.Audio || null;
        const audioData = overrideAudioData && typeof overrideAudioData === 'object'
            ? (baseAudio ? { ...baseAudio, ...overrideAudioData } : overrideAudioData)
            : baseAudio;
        if (!audioData || !audioData.assetId) return null;

        if (this._needsUnlock() && !this.isUnlocked) {
            const isAlreadyPending = this.pendingAutoplayAudio.some(
                item => !item.isDirectSound && item.entity.id === entity.id && item.audioData.assetId === audioData.assetId
            );
            if (!isAlreadyPending) {
                this.pendingAutoplayAudio.push({ entity, audioData });
            }

            this._attachUnlockListenersIfNeeded();
            return null;
        }

        const audioBuffer = this.game.world.audios?.[audioData.assetId];
        if (!audioBuffer) {
            this._requestLazyAudio(audioData.assetId, () => this.play(entity, overrideAudioData));
            return null;
        }

        const source = this.context.createBufferSource();
        source.buffer = audioBuffer;
        const now = this.context.currentTime || 0;
        const playbackRate = Number(audioData.pitch ?? 1.0) || 1.0;
        const isLoop = Boolean(audioData.loop ?? false);
        const startWhen = audioData.when !== undefined ? Math.max(now, Number(audioData.when) || 0) : now;
        const startOffset = this._normalizeOffset(audioBuffer, audioData.offset, isLoop);

        source.playbackRate.value = playbackRate;
        source.loop = isLoop;

        const gainNode = this.context.createGain();
        const rawVol = audioData.volume ?? 100;
        const safeVol = Math.max(0, Math.min(100, Number(rawVol)));
        const targetVolume = audioData.isMute ? 0 : (safeVol / 100);
        const fadeInDuration = audioData.fadeIn || 0;

        if (fadeInDuration > 0) {
            gainNode.gain.setValueAtTime(0, startWhen);
            gainNode.gain.linearRampToValueAtTime(targetVolume, startWhen + fadeInDuration);
        } else {
            gainNode.gain.value = targetVolume;
        }

        source.connect(gainNode);

        let finalNode = gainNode;
        let pannerNode = null;

        if (audioData.spatial && !audioData.persist) {
            pannerNode = this.context.createPanner();
            pannerNode.panningModel = audioData.panningModel || 'equalpower';
            pannerNode.distanceModel = 'inverse';
            pannerNode.refDistance = audioData.refDistance ?? 100;
            pannerNode.maxDistance = audioData.maxDistance ?? 1000;
            pannerNode.rolloffFactor = 1;

            const transform = entity.components?.Transform;
            if (transform) {
                pannerNode.positionX.value = transform.x;
                pannerNode.positionY.value = transform.y;
                pannerNode.positionZ.value = 0;
            }

            gainNode.connect(pannerNode);
            finalNode = pannerNode;
        }

        const rawType = audioData.audioType || audioData.type || 'sfx';
        const channelType = (rawType === 'background' || rawType === 'voice') ? rawType : 'sfx';
        const targetBus = this.buses[channelType] || this.buses.sfx;

        finalNode.connect(targetBus.gain);
        source.start(startWhen, startOffset);

        const nodeId = audioData._reuseNodeId || ((typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('audio_' + Math.random().toString(36).slice(2)));
        const entry = {
            entity,
            source,
            gainNode,
            pannerNode,
            targetVolume,
            audioData,
            channel: channelType,
            buffer: audioBuffer,
            startedAt: startWhen,
            offset: startOffset,
            playbackRate,
            loop: isLoop,
            paused: false,
            pausedOffset: 0
        };
        this.activeNodes.set(nodeId, entry);

        source.onended = () => {
            if (this.activeNodes.get(nodeId)?.source === source) {
                this.activeNodes.delete(nodeId);
            }
        };
        return nodeId;
    }

    // Plays a sound asset directly without an entity binding
    playSound(assetIdOrBuffer, options = {}) {
        if (!assetIdOrBuffer) return null;
        if (this._needsUnlock()) {
            this.context.resume().then(() => {
                if (this.context.state === 'running') {
                    this.isUnlocked = true;
                }
            }).catch(() => {});

            if (!this.isUnlocked) {
                const isAlreadyPending = this.pendingAutoplayAudio.some(
                    item => item.isDirectSound && item.assetIdOrBuffer === assetIdOrBuffer
                );
                if (!isAlreadyPending) {
                    this.pendingAutoplayAudio.push({ isDirectSound: true, assetIdOrBuffer, options });
                }
                this._attachUnlockListenersIfNeeded();
                return null;
            }
        }

        let audioBuffer = null;
        if (typeof assetIdOrBuffer === 'string') {
            audioBuffer = this.game.world?.audios?.[assetIdOrBuffer];
        } else if (typeof assetIdOrBuffer === 'object') {
            audioBuffer = assetIdOrBuffer;
        }
        if (!audioBuffer) {
            if (typeof assetIdOrBuffer === 'string') {
                this._requestLazyAudio(assetIdOrBuffer, () => this.playSound(assetIdOrBuffer, options));
            }
            return null;
        }

        const source = this.context.createBufferSource();
        source.buffer = audioBuffer;
        const now = this.context.currentTime || 0;
        const playbackRate = Number(options.pitch ?? 1.0) || 1.0;
        const isLoop = Boolean(options.loop ?? false);
        const startWhen = options.when !== undefined ? Math.max(now, Number(options.when) || 0) : now;
        const startOffset = this._normalizeOffset(audioBuffer, options.offset, isLoop);

        source.playbackRate.value = playbackRate;
        source.loop = isLoop;

        const gainNode = this.context.createGain();
        const rawVol = options.volume ?? 100;
        const safeVol = Math.max(0, Math.min(100, Number(rawVol)));
        const targetVolume = options.isMute ? 0 : (safeVol / 100);
        gainNode.gain.value = targetVolume;
        source.connect(gainNode);

        const rawType = options.audioType || options.type || 'sfx';
        const channelType = (rawType === 'background' || rawType === 'voice') ? rawType : 'sfx';
        const targetBus = this.buses[channelType] || this.buses.sfx;

        gainNode.connect(targetBus.gain);
        source.start(startWhen, startOffset);

        const nodeId = options._reuseNodeId || ((typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('audio_' + Math.random().toString(36).slice(2)));
        const entry = {
            entity: null,
            source,
            gainNode,
            targetVolume,
            audioData: options,
            channel: channelType,
            buffer: audioBuffer,
            startedAt: startWhen,
            offset: startOffset,
            playbackRate,
            loop: isLoop,
            paused: false,
            pausedOffset: 0
        };
        this.activeNodes.set(nodeId, entry);

        source.onended = () => {
            if (this.activeNodes.get(nodeId)?.source === source) {
                this.activeNodes.delete(nodeId);
            }
        };
        return nodeId;
    }

    _normalizeOffset(buffer, rawOffset, isLoop = false) {
        let offset = Number(rawOffset);
        if (!Number.isFinite(offset) || offset < 0) offset = 0;
        const duration = Number(buffer?.duration);
        if (Number.isFinite(duration) && duration > 0) {
            offset = isLoop ? (offset % duration) : Math.min(offset, duration);
        }
        return offset;
    }

    _computePlaybackPosition(nodeData) {
        if (!nodeData) return 0;
        if (nodeData.paused) return nodeData.pausedOffset || 0;
        const now = this.context?.currentTime ?? 0;
        const elapsed = Math.max(0, now - (nodeData.startedAt ?? 0)) * (nodeData.playbackRate ?? 1);
        let pos = (nodeData.offset || 0) + elapsed;
        const duration = Number(nodeData.buffer?.duration);
        if (Number.isFinite(duration) && duration > 0) {
            pos = nodeData.loop ? (pos % duration) : Math.min(pos, duration);
        }
        return pos;
    }

    _findEntry(map, entityOrId) {
        const targetId = typeof entityOrId === 'string' ? entityOrId : entityOrId?.id;
        if (!targetId) return null;
        if (map.has(targetId)) {
            return { nodeId: targetId, nodeData: map.get(targetId) };
        }
        for (const [nodeId, nodeData] of map.entries()) {
            if (nodeData.entity?.id === targetId) {
                return { nodeId, nodeData };
            }
        }
        return null;
    }

    getCurrentTime() {
        return this.context?.currentTime ?? 0;
    }

    getPlaybackPosition(entityOrNodeId) {
        const active = this._findEntry(this.activeNodes, entityOrNodeId);
        if (active) return this._computePlaybackPosition(active.nodeData);
        const paused = this._findEntry(this.pausedNodes, entityOrNodeId);
        if (paused) return paused.nodeData.pausedOffset || 0;
        return 0;
    }

    getDuration(entityOrNodeId) {
        const active = this._findEntry(this.activeNodes, entityOrNodeId);
        if (active) return Number(active.nodeData.buffer?.duration) || 0;
        const paused = this._findEntry(this.pausedNodes, entityOrNodeId);
        if (paused) return Number(paused.nodeData.buffer?.duration) || 0;
        return 0;
    }

    playAt(entityOrAssetId, when, options = {}) {
        const opts = { ...options, when };
        if (entityOrAssetId && typeof entityOrAssetId === 'object' && entityOrAssetId.components?.Audio) {
            return this.play(entityOrAssetId, opts);
        }
        return this.playSound(entityOrAssetId, opts);
    }

    pause(entityOrNodeId) {
        const targetId = typeof entityOrNodeId === 'string' ? entityOrNodeId : entityOrNodeId?.id;
        if (!targetId) return false;

        let pausedAny = false;
        for (const [nodeId, nodeData] of [...this.activeNodes.entries()]) {
            if (nodeId === targetId || nodeData.entity?.id === targetId) {
                const pos = this._computePlaybackPosition(nodeData);
                this.activeNodes.delete(nodeId);
                try { nodeData.source.stop(); } catch (e) {}
                this.pausedNodes.set(nodeId, { ...nodeData, source: null, paused: true, pausedOffset: pos });
                pausedAny = true;
            }
        }
        return pausedAny;
    }

    resume(entityOrNodeId) {
        const targetId = typeof entityOrNodeId === 'string' ? entityOrNodeId : entityOrNodeId?.id;
        if (!targetId) return null;

        let resumedId = null;
        for (const [nodeId, nodeData] of [...this.pausedNodes.entries()]) {
            if (nodeId === targetId || nodeData.entity?.id === targetId) {
                this.pausedNodes.delete(nodeId);
                const opts = { ...nodeData.audioData, offset: nodeData.pausedOffset || 0, when: this.getCurrentTime(), fadeIn: 0, _reuseNodeId: nodeId };
                if (nodeData.entity) {
                    resumedId = this.play(nodeData.entity, opts);
                } else {
                    resumedId = this.playSound(nodeData.buffer, opts);
                }
            }
        }
        return resumedId;
    }

    seek(entityOrNodeId, timeSec) {
        const targetId = typeof entityOrNodeId === 'string' ? entityOrNodeId : entityOrNodeId?.id;
        if (!targetId) return false;

        let sought = false;
        for (const [nodeId, nodeData] of [...this.activeNodes.entries()]) {
            if (nodeId === targetId || nodeData.entity?.id === targetId) {
                const nextOffset = this._normalizeOffset(nodeData.buffer, timeSec, nodeData.loop);
                this.activeNodes.delete(nodeId);
                try { nodeData.source.stop(); } catch (e) {}
                const opts = { ...nodeData.audioData, offset: nextOffset, when: this.getCurrentTime(), fadeIn: 0, _reuseNodeId: nodeId };
                if (nodeData.entity) {
                    this.play(nodeData.entity, opts);
                } else {
                    this.playSound(nodeData.buffer, opts);
                }
                sought = true;
            }
        }
        for (const [nodeId, nodeData] of this.pausedNodes.entries()) {
            if (nodeId === targetId || nodeData.entity?.id === targetId) {
                nodeData.pausedOffset = this._normalizeOffset(nodeData.buffer, timeSec, nodeData.loop);
                sought = true;
            }
        }
        return sought;
    }

    // Stops all active and paused audio nodes across all channels
    stopAll() {
        for (const [nodeId, nodeData] of this.activeNodes.entries()) {
            try { nodeData.source.stop(); } catch(e) {}
            this.activeNodes.delete(nodeId);
        }
        this.pausedNodes.clear();
    }

    // Stops active or paused audio playback for a specific entity or nodeId
    stop(entityOrId) {
        const targetId = typeof entityOrId === 'string' ? entityOrId : entityOrId?.id;
        if (!targetId) return;

        const now = this.context.currentTime;

        for (const [nodeId, nodeData] of this.activeNodes.entries()) {
            if (nodeId === targetId || nodeData.entity?.id === targetId) {
                const { source, gainNode, audioData } = nodeData;
                const fadeOutDuration = audioData.fadeOut || 0;

                if (fadeOutDuration > 0) {
                    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
                    gainNode.gain.linearRampToValueAtTime(0, now + fadeOutDuration);
                    
                    setTimeout(() => {
                        try { source.stop(); } catch(e) {}
                    }, fadeOutDuration * 1000);
                } else {
                    try { source.stop(); } catch(e) {}
                }

                this.activeNodes.delete(nodeId);
            }
        }

        for (const [nodeId, nodeData] of this.pausedNodes.entries()) {
            if (nodeId === targetId || nodeData.entity?.id === targetId) {
                this.pausedNodes.delete(nodeId);
            }
        }
    }

    handleSceneTransition(newEntities) {
        const upcomingPersistentAssets = new Set();
        
        newEntities.forEach(entity => {
            const audioComp = entity.components?.Audio;
            if (audioComp && audioComp.persist && audioComp.autoplay && audioComp.assetId) {
                upcomingPersistentAssets.add(audioComp.assetId);
            }
        });

        const now = this.context.currentTime;

        for (const [nodeId, nodeData] of this.activeNodes.entries()) {
            const { source, gainNode, audioData } = nodeData;

            if (audioData.persist) {
                if (upcomingPersistentAssets.has(audioData.assetId)) {
                    nodeData.keptAlive = true; 
                }
            } else {
                const fadeOutDuration = audioData.fadeOut || 0;
                
                if (fadeOutDuration > 0) {
                    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
                    gainNode.gain.linearRampToValueAtTime(0, now + fadeOutDuration);
                    
                    setTimeout(() => {
                        try { source.stop(); } catch(e) {}
                    }, fadeOutDuration * 1000);
                } else {
                    try { source.stop(); } catch(e) {}
                }
                
                this.activeNodes.delete(nodeId);
            }
        }

        for (const [nodeId, nodeData] of this.pausedNodes.entries()) {
            if (!nodeData.audioData.persist) {
                this.pausedNodes.delete(nodeId);
            }
        }
    }

    startSceneAutoplay(world) {
        world.entities.forEach(entity => {
            const audioComp = entity.components?.Audio;
            if (audioComp && audioComp.autoplay && audioComp.assetId) {
                let isAlreadyPlaying = false;

                for (const nodeData of this.activeNodes.values()) {
                    if (nodeData.audioData.assetId === audioComp.assetId && nodeData.keptAlive) {
                        isAlreadyPlaying = true;
                        nodeData.keptAlive = false; 
                        nodeData.entity = entity;   
                        break;
                    }
                }

                if (!isAlreadyPlaying) {
                    this.play(entity, audioComp);
                }
            }
        });
    }

    update() {
        if (!this.game.camera || this._needsUnlock()) return;

        const listener = this.context.listener;
        listener.positionX.value = this.game.camera.x;
        listener.positionY.value = this.game.camera.y;
        listener.positionZ.value = 300; 

        for (const [nodeId, nodeData] of this.activeNodes.entries()) {
            const { entity, pannerNode, audioData } = nodeData;

            if (audioData.persist || !entity || !entity.components?.Transform) {
                continue; 
            }

            if (pannerNode) {
                const transform = entity.components.Transform;
                pannerNode.positionX.value = transform.x;
                pannerNode.positionY.value = transform.y;
            }
        }
    }
}
