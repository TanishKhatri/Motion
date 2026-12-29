export type Tabs = { ids: string[]; selected: string }

export function openTab(tabs: Tabs, id: string, separate = false): Tabs {
  const { ids, selected } = tabs
  if (id === selected) return tabs
  if (ids.includes(id)) return { ids, selected: id }
  return {
    ids: separate || !ids.length ? [...ids, id] : ids.map(key => key === selected ? id : key),
    selected: id,
  }
}

// Closing a tab and trashing a page tree both select the nearest surviving tab.
export function filterTabs(tabs: Tabs, keep: (id: string) => boolean, fallback = ''): Tabs {
  const ids = tabs.ids.filter(keep)
  if (ids.length === tabs.ids.length) return tabs
  if (!ids.length) return { ids: fallback ? [fallback] : [], selected: fallback }
  const index = tabs.ids.indexOf(tabs.selected)
  const next = tabs.ids.slice(index).find(keep)
  return { ids, selected: next ?? ids[ids.length - 1] }
}

// Keep the row stable unless the selected tab falls outside it or space opens up.
export function firstVisibleTab({ ids, selected }: Tabs, capacity: number, start: number) {
  const index = ids.indexOf(selected)
  return Math.max(0, index - capacity + 1, Math.min(start, index, ids.length - capacity))
}
