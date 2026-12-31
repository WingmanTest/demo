// PERF-01..03 raw frame timing & render-cost exporter (non-visual).
// Separates loading time, suspended/hidden time, UI update cost, and rendered frame intervals.
export function createPerfExport({ renderer, getScene, getActors, getPeers }) {
  const MAX_SAMPLES = 6000;
  const bootStart = performance.now();
  let firstFrameAt = null;
  let lastFrameAt = null;
  let hiddenAt = document.hidden ? performance.now() : null;
  let suspendedTotalMs = 0;
  let suspendedEvents = 0;
  let uiStart = 0, curUiMs = 0;
  let renderStart = 0, curRenderMs = 0;
  const samples = [];

  document.addEventListener('visibilitychange', () => {
    const now = performance.now();
    if (document.hidden) {
      if (hiddenAt == null) { hiddenAt = now; suspendedEvents++; }
    } else if (hiddenAt != null) {
      suspendedTotalMs += Math.max(0, now - hiddenAt);
      hiddenAt = null;
      lastFrameAt = null; // do not count wake gap as a rendered frame interval
    }
  });

  function beginUi() { uiStart = performance.now(); }
  function endUi() { curUiMs = +(performance.now() - uiStart).toFixed(3); }
  function beginRender() { renderStart = performance.now(); }
  function endRender() {
    const now = performance.now();
    curRenderMs = +(now - renderStart).toFixed(3);
    if (firstFrameAt == null) firstFrameAt = now;
    if (document.hidden) return;
    if (lastFrameAt != null) {
      const dtMs = +(now - lastFrameAt).toFixed(3);
      const info = renderer && renderer.info ? renderer.info : null;
      const rec = {
        t: +now.toFixed(1),
        dtMs,
        uiMs: curUiMs,
        renderMs: curRenderMs,
        scene: getScene ? getScene() : 'unknown',
        dpr: renderer ? +renderer.getPixelRatio().toFixed(2) : 1,
        passes: 1,
        draws: info ? info.render.calls : 0,
        triangles: info ? info.render.triangles : 0,
        textures: info ? info.memory.textures : 0,
        visibleActors: getActors ? getActors() : 0,
        peerCount: getPeers ? getPeers() : 0,
      };
      samples.push(rec);
      if (samples.length > MAX_SAMPLES) samples.shift();
    }
    lastFrameAt = now;
  }

  function pct(sorted, p) {
    if (!sorted.length) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
    return sorted[idx];
  }

  function summary() {
    const dts = samples.map((s) => s.dtMs).sort((a, b) => a - b);
    const uis = samples.map((s) => s.uiMs).sort((a, b) => a - b);
    const rns = samples.map((s) => s.renderMs);
    const draws = samples.map((s) => s.draws);
    const tris = samples.map((s) => s.triangles);
    const acts = samples.map((s) => s.visibleActors);
    const medDt = pct(dts, 0.5);
    const avg = (a) => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : 0;
    const last = samples[samples.length - 1] || null;
    return {
      frames: samples.length,
      loadingMs: firstFrameAt != null ? Math.round(firstFrameAt - bootStart) : null,
      suspendedTotalMs: Math.round(suspendedTotalMs),
      suspendedEvents,
      medianFrameMs: +medDt.toFixed(2),
      medianFps: medDt > 0 ? +(1000 / medDt).toFixed(2) : 0,
      p95FrameMs: +pct(dts, 0.95).toFixed(2),
      stallsOver100ms: dts.filter((x) => x > 100).length,
      avgUiMs: avg(uis),
      p95UiMs: +pct(uis, 0.95).toFixed(2),
      avgRenderMs: avg(rns),
      avgDraws: avg(draws),
      maxDraws: draws.length ? Math.max(...draws) : 0,
      avgTriangles: avg(tris),
      maxTriangles: tris.length ? Math.max(...tris) : 0,
      textures: last ? last.textures : 0,
      avgVisibleActors: avg(acts),
      peerCount: last ? last.peerCount : 0,
      dpr: last ? last.dpr : (renderer ? renderer.getPixelRatio() : 1),
      scene: last ? last.scene : (getScene ? getScene() : 'unknown'),
    };
  }

  function reset() { samples.length = 0; lastFrameAt = null; }
  function exportJSON() {
    return {
      schema: 'still_here_perf_v1',
      capturedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
      summary: summary(),
      samples: samples.slice(),
    };
  }

  const api = { beginUi, endUi, beginRender, endRender, summary, reset, exportJSON, samples };
  try { window.__perfExport = api; } catch (e) {}
  return api;
}
