// Shared KTX2 GPU texture loader, fallback manager, and GPU resource deduplication for world textures.
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const TRANSCODER_PATH = './vendor/three/addons/libs/basis_v4/';

// Eligible standalone world textures -> UASTC KTX2 twin path
const KTX2_MAP = {
  './assets/field07/strike.png': './assets/field07/ktx2/strike.ktx2',
  './assets/field07/meadow-color.jpg': './assets/field07/ktx2/meadow-color.ktx2',
  './assets/field07/meadow-detail.jpg': './assets/field07/ktx2/meadow-detail.ktx2',
  './assets/field07/outcrop-color.jpg': './assets/field07/ktx2/outcrop-color.ktx2',
  './assets/field07/outcrop-detail.jpg': './assets/field07/ktx2/outcrop-detail.ktx2',
  './assets/field07/lane-color.jpg': './assets/field07/ktx2/lane-color.ktx2',
  './assets/field07/lane-detail.jpg': './assets/field07/ktx2/lane-detail.ktx2',
  './assets/field07/strokes.png': './assets/field07/ktx2/strokes.ktx2',
  './assets/grove08/wood.jpg': './assets/grove08/ktx2/wood.ktx2',
  './assets/grove08/relief.jpg': './assets/grove08/ktx2/relief.ktx2',
  './assets/open_world/textures/jpg/weathered_planks_diff.jpg': './assets/open_world/textures/ktx2_uastc/weathered_planks_diff.ktx2',
  './assets/env/path_cobble.jpg': './assets/env/ktx2/path_cobble.ktx2',
};

let _renderer = null;
let _ktx2Loader = null;
let _texLoader = null;
let _supported = false;
let _placeholder = null;

const _standaloneCache = new Map(); // cacheKey -> Promise<THREE.Texture>
const _gltfTexCache = new Map();    // dedupeKey -> THREE.Texture

function getQueryOverride() {
  try {
    const q = new URLSearchParams(location.search).get('ktx2');
    if (q === '0' || q === 'false') return false;
    if (q === '1' || q === 'true') return true;
  } catch (_) {}
  return null;
}

export function initWorldTex(renderer) {
  if (!renderer) return;
  _renderer = renderer;
  const ext = renderer.extensions;
  const hw = !!(
    ext.has('WEBGL_compressed_texture_astc') ||
    ext.has('WEBGL_compressed_texture_etc') ||
    ext.has('WEBGL_compressed_texture_s3tc') ||
    ext.has('EXT_texture_compression_bptc')
  );
  const ov = getQueryOverride();
  _supported = ov !== null ? ov : hw;
  if (!_ktx2Loader) {
    _ktx2Loader = new KTX2Loader().setTranscoderPath(TRANSCODER_PATH).detectSupport(renderer);
  }
}

export function hasWorldKTX2() {
  const ov = getQueryOverride();
  if (ov !== null) return ov;
  return _supported;
}

export function getWorldKTX2Loader(renderer) {
  if (renderer && (!_ktx2Loader || _renderer !== renderer)) initWorldTex(renderer);
  return _ktx2Loader;
}

function getTexLoader() {
  if (!_texLoader) _texLoader = new THREE.TextureLoader();
  return _texLoader;
}

function getPlaceholder() {
  if (!_placeholder) {
    _placeholder = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    _placeholder.needsUpdate = true;
  }
  return _placeholder;
}

function normalizeUrl(url) {
  return String(url).split('?')[0];
}

function applyOpts(tex, opts, isKtx2) {
  if (opts.wrapS !== undefined) tex.wrapS = opts.wrapS;
  if (opts.wrapT !== undefined) tex.wrapT = opts.wrapT;
  if (opts.anisotropy !== undefined) tex.anisotropy = opts.anisotropy;
  if (opts.colorSpace !== undefined) tex.colorSpace = opts.colorSpace;
  // Compressed KTX2 textures cannot be flipped by WebGL; their Y orientation is baked at encode time.
  if (!isKtx2 && opts.flipY !== undefined) tex.flipY = opts.flipY;
  tex.needsUpdate = true;
  return tex;
}

export function loadWorldTexture(url, opts = {}) {
  const clean = normalizeUrl(url);
  const useCache = opts.cache !== false;
  const key = clean + '|' + (opts.wrapS ?? '') + '|' + (opts.wrapT ?? '') + '|' + (opts.colorSpace ?? '') + '|' + (opts.flipY ?? '');
  if (useCache && _standaloneCache.has(key)) return _standaloneCache.get(key);

  const p = (async () => {
    const ktx2Url = KTX2_MAP[clean];
    if (ktx2Url && hasWorldKTX2() && _ktx2Loader) {
      try {
        const tex = await _ktx2Loader.loadAsync(ktx2Url);
        tex.name = ktx2Url;
        return applyOpts(tex, opts, true);
      } catch (e) {
        console.warn('[world_tex] KTX2 failed, falling back to source:', clean, e);
      }
    }
    const tex = await getTexLoader().loadAsync(url);
    tex.name = clean;
    return applyOpts(tex, opts, false);
  })();

  if (useCache) {
    _standaloneCache.set(key, p);
    p.catch(() => _standaloneCache.delete(key));
  }
  return p;
}

// Returns a shader uniform { value } immediately and swaps in the shared texture once loaded.
export function loadWorldTextureUniform(url, opts = {}) {
  const u = { value: getPlaceholder() };
  loadWorldTexture(url, opts).then((tex) => {
    u.value = tex;
  }).catch(() => {});
  return u;
}

// Shares identical KTX2 textures across separately loaded open-world GLBs (matched by content-hash name).
export function dedupeGltfTextures(root) {
  if (!root) return 0;
  let shared = 0;
  const slots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      for (const s of slots) {
        const t = m[s];
        if (!t || !t.name || !t.name.startsWith('ktx2_')) continue;
        const k = t.name + '|' + t.colorSpace + '|' + t.wrapS + '|' + t.wrapT;
        const existing = _gltfTexCache.get(k);
        if (existing && existing !== t) {
          m[s] = existing;
          m.needsUpdate = true;
          t.dispose();
          shared++;
        } else if (!existing) {
          _gltfTexCache.set(k, t);
        }
      }
    }
  });
  return shared;
}
