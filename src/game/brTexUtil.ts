import * as THREE from 'three';

/**
 * Converts a 2D canvas into a raw RGBA DataTexture so WebGL2 uploads bypass
 * mobile Chrome HTMLCanvasElement / SRGB8_ALPHA8 / mipmap driver bugs that
 * cause procedural CanvasTextures to render pure black.
 */
export function canvasToDataTexture(
  canvas: HTMLCanvasElement,
  srgb = true
): THREE.DataTexture {
  const w = Math.max(1, canvas.width);
  const h = Math.max(1, canvas.height);
  const ctx = canvas.getContext('2d');
  const raw = ctx ? ctx.getImageData(0, 0, w, h).data : new Uint8ClampedArray(w * h * 4);
  const data = new Uint8Array(raw.length);
  data.set(raw);
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.flipY = true;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function updateDataTextureFromCanvas(
  tex: THREE.DataTexture,
  canvas: HTMLCanvasElement
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const raw = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const dst = tex.image.data as Uint8Array;
  if (dst && dst.length === raw.length) {
    dst.set(raw);
    tex.needsUpdate = true;
  }
}

