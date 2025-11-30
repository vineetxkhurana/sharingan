/**
 * @fileoverview Sharingan content script.
 * Detects video elements, creates WebGL canvas overlays, and applies filters.
 */

(function() {
    'use strict';

    console.log('[Sharingan] Content script loaded');

    /** @type {string} */
    let mode = 'off';
    /** @type {boolean} */
    let enabled = false;
    /** @type {Map<HTMLVideoElement, Overlay>} */
    const overlays = new Map();
    /** @type {number|null} */
    let rafId = null;

    /**
     * @class Overlay
     * Manages WebGL canvas overlay for a video element.
     */
    class Overlay {
        /**
         * @param {HTMLVideoElement} video - Target video element.
         */
        constructor(video) {
            this.video = video;
            this.canvas = document.createElement('canvas');
            this.gl = null;
            this.programs = {};
            this.buffers = null;
            this.texture = null;
            this.tainted = false;
            this._init();
        }

        /**
         * Initializes canvas, WebGL context, and event bindings.
         * @private
         */
        _init() {
            // Attempt CORS - only effective if set before source loads
            if (!this.video.crossOrigin) {
                this.video.crossOrigin = 'anonymous';
            }

            this.canvas.className = 'sharingan-canvas';
            // Position canvas exactly where video is
            this.canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;';

            this.gl = this.canvas.getContext('webgl', { alpha: false, premultipliedAlpha: false });
            if (!this.gl) {
                console.error('[Sharingan] WebGL unavailable');
                return;
            }

            this._setupGL();

            // Insert canvas as sibling right after video
            const parent = this.video.parentElement;
            if (parent) {
                // Ensure parent has relative positioning for absolute canvas
                const parentPos = getComputedStyle(parent).position;
                if (parentPos === 'static') {
                    parent.style.position = 'relative';
                }
                this.video.after(this.canvas);
            } else {
                document.body.appendChild(this.canvas);
            }
            
            this._sync();

            this._ro = new ResizeObserver(() => this._sync());
            this._ro.observe(this.video);
            document.addEventListener('fullscreenchange', () => setTimeout(() => this._sync(), 100));
        }

        /**
         * Sets up WebGL resources.
         * @private
         */
        _setupGL() {
            const gl = this.gl;
            this.buffers = glCreateQuadBuffers(gl);
            this.texture = glCreateVideoTexture(gl);

            for (const [name, frag] of Object.entries(SHADERS)) {
                const p = glCreateProgram(gl, VERTEX_SHADER, frag);
                if (p) this.programs[name] = p;
            }
        }

        /**
         * Synchronizes canvas position/size with video.
         * @private
         */
        _sync() {
            // Match video dimensions
            const w = this.video.offsetWidth || this.video.clientWidth;
            const h = this.video.offsetHeight || this.video.clientHeight;
            
            this.canvas.style.width = `${w}px`;
            this.canvas.style.height = `${h}px`;

            const dpr = window.devicePixelRatio || 1;
            this.canvas.width = w * dpr;
            this.canvas.height = h * dpr;
            this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height);
        }

        /**
         * Renders one frame with the specified filter mode.
         * @param {string} m - Filter mode.
         */
        render(m) {
            if (!this.gl || this.tainted || this.video.readyState < 2) return;

            const gl = this.gl;
            const prog = this.programs[m] || this.programs.off;
            if (!prog) return;

            gl.useProgram(prog);
            glBindAttributes(gl, prog, this.buffers.pos, this.buffers.tex);

            gl.bindTexture(gl.TEXTURE_2D, this.texture);
            try {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.video);
            } catch (e) {
                // CORS restriction - canvas is tainted
                console.warn('[Sharingan] CORS blocked, disabling overlay');
                this.tainted = true;
                this.hide();
                return;
            }

            gl.uniform1i(gl.getUniformLocation(prog, 'u_texture'), 0);
            const resLoc = gl.getUniformLocation(prog, 'u_resolution');
            if (resLoc) gl.uniform2f(resLoc, this.canvas.width, this.canvas.height);

            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }

        /** Shows the overlay and hides original video. */
        show() {
            this.canvas.style.display = 'block';
            // Make video invisible but keep it playing (for audio and frame source)
            this.video.style.opacity = '0';
            this._sync();
        }

        /** Hides the overlay and restores original video. */
        hide() {
            this.canvas.style.display = 'none';
            // Restore video visibility
            this.video.style.opacity = '1';
        }

        /** Cleans up resources. */
        destroy() {
            this._ro?.disconnect();
            this.canvas.remove();
            // Restore video visibility
            this.video.style.opacity = '1';
            if (this.gl) {
                Object.values(this.programs).forEach(p => this.gl.deleteProgram(p));
                this.gl.deleteTexture(this.texture);
                this.gl.deleteBuffer(this.buffers?.pos);
                this.gl.deleteBuffer(this.buffers?.tex);
            }
        }
    }

    /**
     * Scans DOM for video elements and creates overlays.
     */
    function scan() {
        const videos = document.querySelectorAll('video');
        console.log('[Sharingan] Found', videos.length, 'video(s)');
        videos.forEach(v => {
            console.log('[Sharingan] Video:', v.offsetWidth, 'x', v.offsetHeight, 'readyState:', v.readyState);
            if (!overlays.has(v) && v.offsetWidth > 100) {
                console.log('[Sharingan] Creating overlay');
                overlays.set(v, new Overlay(v));
            }
        });
        // Cleanup removed videos
        for (const [v, o] of overlays) {
            if (!document.contains(v)) {
                o.destroy();
                overlays.delete(v);
            }
        }
    }

    /**
     * Main render loop.
     */
    function loop() {
        if (!enabled) { rafId = null; return; }
        for (const o of overlays.values()) {
            if (!o.video.paused && !o.tainted) o.render(mode);
        }
        rafId = requestAnimationFrame(loop);
    }

    /**
     * Starts rendering.
     */
    function start() {
        if (rafId === null) loop();
        overlays.forEach(o => o.show());
    }

    /**
     * Stops rendering.
     */
    function stop() {
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        overlays.forEach(o => o.hide());
    }

    /**
     * Updates state from storage.
     * @param {{enabled?: boolean, mode?: string}} s - State object.
     */
    function update(s) {
        enabled = s.enabled ?? false;
        mode = s.mode ?? 'off';
        console.log('[Sharingan] State:', { enabled, mode });
        if (enabled && mode !== 'off') { scan(); start(); }
        else stop();
    }

    // Load initial state
    chrome.storage.local.get(['enabled', 'mode'], update);

    // Listen for changes
    chrome.storage.onChanged.addListener((c, area) => {
        if (area === 'local') chrome.storage.local.get(['enabled', 'mode'], update);
    });

    // Watch for dynamic videos
    new MutationObserver(() => { if (enabled) scan(); })
        .observe(document.body, { childList: true, subtree: true });

    // Initial scan
    if (document.readyState === 'complete') scan();
    else window.addEventListener('load', scan);
})();
