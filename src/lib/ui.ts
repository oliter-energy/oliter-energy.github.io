import pages from '@/data/pages.json';
import defaults from '@/data/ui-defaults.json';

/**
 * Page copy (labels, buttons, form texts, section headings …) is stored in
 * `src/data/pages.json#ui` so it can be edited from the admin without touching code.
 * Defaults live in `ui-defaults.json`; anything present in pages.json overrides them.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function merge<T>(base: T, override: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return (override === undefined ? base : override) as T;
  }
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    out[key] = key in base ? merge((base as Record<string, unknown>)[key], value) : value;
  }
  return out as T;
}

export type UiCopy = typeof defaults;

const overrides = (pages as { ui?: unknown }).ui;
export const ui: UiCopy = merge(defaults, overrides);

/** Replace `{name}` placeholders in a copy template. */
export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return String(template).replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}
