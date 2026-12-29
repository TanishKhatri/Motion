import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterTabs, firstVisibleTab, openTab } from '../src/tabs.ts'

const tabs = { ids: ['a', 'b', 'c'], selected: 'b' }

test('ordinary navigation replaces the current tab and separate navigation appends', () => {
  assert.deepEqual(openTab(tabs, 'd'), { ids: ['a', 'd', 'c'], selected: 'd' })
  assert.deepEqual(openTab(tabs, 'd', true), { ids: ['a', 'b', 'c', 'd'], selected: 'd' })
  assert.deepEqual(openTab(tabs, 'a', true), { ...tabs, selected: 'a' })
})

test('a narrow tab bar keeps the selected page visible without closing other tabs', () => {
  assert.equal(firstVisibleTab(tabs, 1, 0), 1)
  assert.equal(firstVisibleTab(openTab(tabs, 'c'), 2, 0), 1)
  assert.equal(firstVisibleTab(tabs, 2, 1), 1)
  assert.equal(firstVisibleTab(tabs, 4, 1), 0)
})

test('closing and trashing preserve selection or choose the next available tab', () => {
  assert.deepEqual(filterTabs(tabs, id => id !== 'a'), { ids: ['b', 'c'], selected: 'b' })
  assert.deepEqual(filterTabs(tabs, id => id !== 'b'), { ids: ['a', 'c'], selected: 'c' })
  assert.deepEqual(filterTabs(tabs, id => id === 'a'), { ids: ['a'], selected: 'a' })
  const empty = filterTabs(tabs, () => false)
  assert.deepEqual(empty, { ids: [], selected: '' })
  assert.deepEqual(openTab(empty, 'd'), { ids: ['d'], selected: 'd' })
  assert.deepEqual(filterTabs(tabs, () => false, 'root'), { ids: ['root'], selected: 'root' })
})
