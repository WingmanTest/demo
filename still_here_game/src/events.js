// Tiny event bus so systems stay decoupled (multiplayer / real assets can subscribe later).
const handlers = new Map();
export const bus = {
  on(name, fn) { if (!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(fn); },
  emit(name, data) { const l = handlers.get(name); if (l) for (const f of l) f(data); }
};
