// A 2D canvas for tests that never look at its pixels: every call is accepted,
// and the few that return something give back a usable shape.
export function canvasContext(extra = {}) {
  const gradient = () => ({ addColorStop() {} });
  const image = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const base = {
    createLinearGradient: gradient, createRadialGradient: gradient, createImageData: image,
    getImageData: (_x, _y, w, h) => image(w, h), measureText: text => ({ width: String(text).length * 10 }), ...extra,
  };
  return new Proxy(base, { get: (object, key) => (key in object ? object[key] : () => {}) });
}
export const fakeCanvas = (extra = {}) => {
  const context = canvasContext(extra);
  return { width: 128, height: 64, getContext: () => context };
};
export const fakeDocument = (extra = {}) => ({ createElement: () => fakeCanvas(extra) });
