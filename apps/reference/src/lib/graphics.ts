export interface GraphicsSupport {
  webgl: boolean;
  /** Software rasterizers (SwiftShader, llvmpipe) can't keep up with live scenes and effects. */
  lowTier: boolean;
}

/** Probes WebGL once; `?webgl=0` forces the no-WebGL path for testing fallbacks. */
export function detectGraphics(): GraphicsSupport {
  if (typeof document === 'undefined') return { webgl: false, lowTier: true };
  if (new URLSearchParams(window.location.search).get('webgl') === '0')
    return { webgl: false, lowTier: true };
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ??
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return { webgl: false, lowTier: true };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { webgl: true, lowTier: /swiftshader|llvmpipe|software|basic render/i.test(renderer) };
  } catch {
    return { webgl: false, lowTier: true };
  }
}
