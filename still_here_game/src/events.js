// Tiny event bus so systems stay decoupled (multiplayer / real assets can subscribe later).
const handlers = new Map();
export const bus = {
  on(name, fn) {
    if (!handlers.has(name)) handlers.set(name, []);
    handlers.get(name).push(fn);
    return () => bus.off(name, fn);
  },
  off(name, fn) {
    const l = handlers.get(name);
    if (!l) return;
    const i = l.indexOf(fn);
    if (i >= 0) l.splice(i, 1);
    if (l.length === 0) handlers.delete(name);
  },
  emit(name, data) {
    const l = handlers.get(name);
    if (l) for (const f of l.slice()) f(data);
  }
};
