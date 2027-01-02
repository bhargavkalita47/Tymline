// Keep labels, SVG geometry and touch coordinates at device resolution.
// Only backing stores for the blur and glass shaders need a pixel budget.
const bridge = typeof window === 'undefined' ? undefined : (window as any).TymlineFeedback
const limited = !!bridge && (bridge.limitedGraphics?.() || (navigator as any).deviceMemory <= 2 || navigator.hardwareConcurrency <= 4)
export const glassDpr = () => Math.min(window.devicePixelRatio || 1, limited ? 1.25 : 2)
