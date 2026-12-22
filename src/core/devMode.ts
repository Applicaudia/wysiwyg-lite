/**
 * Dev-build detection for dev-only assertions (font probe). RN exposes
 * __DEV__; web/tooling exposes process.env.NODE_ENV. Default: dev (fail loud
 * in unknown toolchains rather than silently skipping the alignment check).
 */

interface ProcessLike {
  env?: { NODE_ENV?: string | undefined } | undefined;
}

/** The NODE_ENV value build tooling set for optimized bundles. */
const PRODUCTION_ENV_VALUE = 'production';

export function isDevBuild(): boolean {
  const globals = globalThis as {
    __DEV__?: boolean | undefined;
    process?: ProcessLike | undefined;
  };
  if (typeof globals.__DEV__ === 'boolean') {
    return globals.__DEV__;
  }
  const nodeEnv = globals.process?.env?.NODE_ENV;
  return nodeEnv !== PRODUCTION_ENV_VALUE;
}
