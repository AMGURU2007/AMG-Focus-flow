/**
 * Feature flags — stored as plain `app_settings` keys ('1' / '0').
 * Keep this file dependency-free so it can be imported anywhere.
 */
export const FEATURE_FLAGS = {
  ff_studio_v2: { label: 'Widget Studio V2', default: true },
  dev_monitor: { label: 'Dev Monitor', default: false },
};

const TRUTHY = new Set(['1', 'true', 'on', 'yes']);

export function isFlagOn(settings, key) {
  const def = FEATURE_FLAGS[key];
  if (!def) return false;
  const raw = settings ? settings[key] : undefined;
  if (raw === undefined || raw === null || raw === '') return def.default;
  return TRUTHY.has(String(raw).trim().toLowerCase());
}
