/**
 * @fileoverview GLSL shader sources for Sharingan video filters.
 * Contains vertex shader and fragment shaders for colorblind correction and edge detection.
 */

/**
 * Vertex shader for full-screen quad rendering.
 * @constant {string}
 */
const VERTEX_SHADER = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;

void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
}
`;

/**
 * Passthrough fragment shader (no filter).
 * @constant {string}
 */
const FRAG_PASSTHROUGH = `
precision mediump float;
varying vec2 v_texCoord;
uniform sampler2D u_texture;

void main() {
    gl_FragColor = texture2D(u_texture, v_texCoord);
}
`;

/**
 * Protanopia (red-blind) Daltonization correction shader.
 * Applies simulation matrix then shifts lost color info to visible spectrum.
 * @constant {string}
 */
const FRAG_PROTANOPIA = `
precision mediump float;
varying vec2 v_texCoord;
uniform sampler2D u_texture;

void main() {
    vec4 c = texture2D(u_texture, v_texCoord);
    
    // Protanopia simulation (what colorblind person sees)
    mat3 sim = mat3(
        0.567, 0.433, 0.0,
        0.558, 0.442, 0.0,
        0.0,   0.242, 0.758
    );
    
    // Correction: shift error to blue channel
    mat3 corr = mat3(
        1.0, 0.0, 0.0,
        0.7, 1.0, 0.0,
        0.7, 0.0, 1.0
    );
    
    vec3 err = c.rgb - sim * c.rgb;
    gl_FragColor = vec4(clamp(c.rgb + corr * err, 0.0, 1.0), c.a);
}
`;

/**
 * Deuteranopia (green-blind) Daltonization correction shader.
 * @constant {string}
 */
const FRAG_DEUTERANOPIA = `
precision mediump float;
varying vec2 v_texCoord;
uniform sampler2D u_texture;

void main() {
    vec4 c = texture2D(u_texture, v_texCoord);
    
    mat3 sim = mat3(
        0.625, 0.375, 0.0,
        0.7,   0.3,   0.0,
        0.0,   0.3,   0.7
    );
    
    mat3 corr = mat3(
        1.0, 0.0, 0.0,
        0.7, 1.0, 0.0,
        0.7, 0.0, 1.0
    );
    
    vec3 err = c.rgb - sim * c.rgb;
    gl_FragColor = vec4(clamp(c.rgb + corr * err, 0.0, 1.0), c.a);
}
`;

/**
 * Sobel edge enhancement shader for low-vision users.
 * Detects edges and overlays them on the original image.
 * @constant {string}
 */
const FRAG_EDGE = `
precision mediump float;
varying vec2 v_texCoord;
uniform sampler2D u_texture;
uniform vec2 u_resolution;

void main() {
    vec2 px = 1.0 / u_resolution;
    
    // Luminance samples for 3x3 kernel
    float tl = dot(texture2D(u_texture, v_texCoord + vec2(-px.x, -px.y)).rgb, vec3(0.299, 0.587, 0.114));
    float t  = dot(texture2D(u_texture, v_texCoord + vec2(0.0, -px.y)).rgb, vec3(0.299, 0.587, 0.114));
    float tr = dot(texture2D(u_texture, v_texCoord + vec2(px.x, -px.y)).rgb, vec3(0.299, 0.587, 0.114));
    float l  = dot(texture2D(u_texture, v_texCoord + vec2(-px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
    float r  = dot(texture2D(u_texture, v_texCoord + vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
    float bl = dot(texture2D(u_texture, v_texCoord + vec2(-px.x, px.y)).rgb, vec3(0.299, 0.587, 0.114));
    float b  = dot(texture2D(u_texture, v_texCoord + vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
    float br = dot(texture2D(u_texture, v_texCoord + vec2(px.x, px.y)).rgb, vec3(0.299, 0.587, 0.114));
    
    // Sobel operators
    float gx = -tl - 2.0*l - bl + tr + 2.0*r + br;
    float gy = -tl - 2.0*t - tr + bl + 2.0*b + br;
    float edge = sqrt(gx*gx + gy*gy);
    
    vec4 orig = texture2D(u_texture, v_texCoord);
    gl_FragColor = vec4(clamp(orig.rgb + edge * 1.5, 0.0, 1.0), orig.a);
}
`;

/**
 * Shader source lookup by mode name.
 * @constant {Object.<string, string>}
 */
const SHADERS = {
    off: FRAG_PASSTHROUGH,
    protanopia: FRAG_PROTANOPIA,
    deuteranopia: FRAG_DEUTERANOPIA,
    edge: FRAG_EDGE
};
