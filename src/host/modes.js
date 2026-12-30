// The 0.4.1 registry owns the default, the Legacy switch and old id aliases.
// Names are presentation only. Admission still checks the live composition.
const builtins = new Map([
  ['ptc', '智能体模式'],
  ['chat', '聊天模式'],
  ['standard', '传统模式'],
  ['minimal', '极简模式'],
])

export async function readSessionModes(registry) {
  const roster = typeof registry.remoteExportList === 'function'
    ? await registry.remoteExportList() : null
  const visible = roster?.presets ?? await registry.list()
  const hidden = Object.entries(roster?.unavailable ?? {})
    // An alias (e.g. cordis -> standard) is not another declaration.
    .filter(([id, row]) => row?.id === id && !visible.some(item => item.id === id))
    .map(([, row]) => row)
  const preferred = visible.find(row => row.isDefault)?.id ?? registry.defaultId
  const defaultId = visible.find(row => row.id === preferred)?.id ?? null
  const legacy = new Set(roster?.legacyIds ?? [])
  function describe(row, offered) {
    return {
      ...row,
      name: row.name ?? (roster && builtins.get(row.id)) ?? row.id,
      isDefault: offered && row.id === defaultId,
      offered,
      legacy: legacy.has(row.id),
    }
  }
  return {
    defaultId,
    rows: [...visible.map(row => describe(row, true)), ...hidden.map(row => describe(row, false))],
  }
}
