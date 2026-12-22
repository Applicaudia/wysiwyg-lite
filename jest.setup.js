// jsdom has no canvas implementation and logs a not-implemented error on
// getContext; return null quietly so the dev font probe skips (it handles a
// null context). Individual tests may still spy on this method.
HTMLCanvasElement.prototype.getContext = () => null;
