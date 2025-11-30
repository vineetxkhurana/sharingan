/**
 * @fileoverview WebGL utility functions for Sharingan.
 * Handles shader compilation, program linking, and buffer setup.
 */

/**
 * Compiles a GLSL shader.
 * @param {WebGLRenderingContext} gl - WebGL context.
 * @param {number} type - gl.VERTEX_SHADER or gl.FRAGMENT_SHADER.
 * @param {string} source - GLSL source code.
 * @returns {WebGLShader|null} Compiled shader or null on error.
 */
function glCompileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('[Sharingan] Shader error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

/**
 * Creates and links a WebGL program from shader sources.
 * @param {WebGLRenderingContext} gl - WebGL context.
 * @param {string} vertSrc - Vertex shader source.
 * @param {string} fragSrc - Fragment shader source.
 * @returns {WebGLProgram|null} Linked program or null on error.
 */
function glCreateProgram(gl, vertSrc, fragSrc) {
    const vs = glCompileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = glCompileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);

    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error('[Sharingan] Link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        return null;
    }
    return prog;
}

/**
 * Creates vertex buffers for a full-screen quad.
 * @param {WebGLRenderingContext} gl - WebGL context.
 * @returns {{pos: WebGLBuffer, tex: WebGLBuffer}} Position and texcoord buffers.
 */
function glCreateQuadBuffers(gl) {
    const pos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1,  1, -1,  -1, 1,
        -1,  1,  1, -1,   1, 1
    ]), gl.STATIC_DRAW);

    const tex = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tex);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        0, 1,  1, 1,  0, 0,
        0, 0,  1, 1,  1, 0
    ]), gl.STATIC_DRAW);

    return { pos, tex };
}

/**
 * Creates a texture configured for video frame upload.
 * @param {WebGLRenderingContext} gl - WebGL context.
 * @returns {WebGLTexture} Configured texture.
 */
function glCreateVideoTexture(gl) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
}

/**
 * Binds attribute buffers to a program.
 * @param {WebGLRenderingContext} gl - WebGL context.
 * @param {WebGLProgram} prog - Shader program.
 * @param {WebGLBuffer} posBuf - Position buffer.
 * @param {WebGLBuffer} texBuf - Texcoord buffer.
 */
function glBindAttributes(gl, prog, posBuf, texBuf) {
    const pLoc = gl.getAttribLocation(prog, 'a_position');
    const tLoc = gl.getAttribLocation(prog, 'a_texCoord');

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, texBuf);
    gl.enableVertexAttribArray(tLoc);
    gl.vertexAttribPointer(tLoc, 2, gl.FLOAT, false, 0, 0);
}
