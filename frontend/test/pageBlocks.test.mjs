import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BlockNoteEditor } from '@blocknote/core'
import { initialBlocks, restoreTextCursor } from '../src/pageBlocks.ts'
import { trailingParagraph } from '../src/trailingParagraph.ts'

const blank = { id: 'end', type: 'paragraph', content: [], props: {}, children: [] }
const text = { ...blank, id: 'body', content: [{ type: 'text', text: 'Below', styles: {} }] }
const link = { id: 'link', type: 'subpage', props: { pageId: 'child' }, children: [] }
const child = { id: 'child', trashed: false }

test('typing after a block edit preserves an adjacent non-text block', () => {
  const editor = BlockNoteEditor.create({ initialContent: [text, { type: 'divider' }, blank] })
  editor.setTextCursorPosition(editor.document[1])
  editor.transact(restoreTextCursor)
  editor.transact(tr => tr.insertText('Next'))
  assert.equal(editor.document[1].type, 'divider')
  assert.equal(editor.document[2].content[0].text, 'Next')
})

test('existing subpages go before the final blank line and keep their saved positions', () => {
  const [added, end] = initialBlocks([blank], [child])
  assert.deepEqual(added, { type: 'subpage', props: link.props })
  assert.deepEqual(end, blank)
  const saved = [link, text, blank]
  assert.deepEqual(initialBlocks(saved, [child]), saved)
})

test('removing a stale subpage link preserves the text indented beneath it', () => {
  const saved = [{ ...link, children: [text] }, blank]
  assert.deepEqual(initialBlocks(saved, []), [text, blank])
  assert.deepEqual(initialBlocks(saved, [{ ...child, trashed: true }]), [text, blank])
})

test('empty pages and non-text endings always open with an editable paragraph', () => {
  const tail = { type: 'paragraph' }
  assert.deepEqual(initialBlocks([], []), [tail])
  assert.deepEqual(initialBlocks([link], [child]), [link, tail])
  for (const last of [text, { ...blank, children: [text] }, { type: 'divider', children: [] }]) {
    assert.deepEqual(initialBlocks([last], []), [last, tail])
  }
})

test('typing on the last line appends one blank paragraph and deleting it replaces it', () => {
  const editor = BlockNoteEditor.create({ trailingBlock: false, extensions: [trailingParagraph] })
  // Headless editors don't mount the view that normally installs the plugins.
  const plugins = editor.getExtension(trailingParagraph).prosemirrorPlugins
  let state = editor.prosemirrorState.reconfigure({ plugins })
  for (const character of 'Hello') state = state.apply(state.tr.insertText(character))
  const group = state.doc.lastChild
  assert.equal(group.childCount, 2)
  assert.equal(group.firstChild.textContent, 'Hello')
  const end = state.doc.content.size - 1
  state = state.apply(state.tr.delete(end - group.lastChild.nodeSize, end))
  assert.equal(state.doc.lastChild.childCount, 2)
  assert.equal(state.doc.lastChild.lastChild.firstChild.type.name, 'paragraph')
  assert.equal(state.doc.lastChild.lastChild.textContent, '')
})
