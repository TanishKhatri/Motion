import { blockToNode, createExtension } from '@blocknote/core'
import { Plugin } from 'prosemirror-state'

// Keep the last line editable by keyboard and touch, including after a non-text
// block. Append in the same transaction cycle so Undo also undoes the extra line.
export const trailingParagraph = createExtension({
  key: 'trailingParagraph',
  prosemirrorPlugins: [new Plugin({
    appendTransaction(transactions, _oldState, state) {
      if (!transactions.some(tr => tr.docChanged)) return
      const last = state.doc.lastChild?.lastChild
      const line = last?.firstChild
      if (line?.type.name === 'paragraph' && !line.content.size && last?.childCount === 1) return
      const blank = blockToNode({ type: 'paragraph' }, state.schema)
      return state.tr.insert(state.doc.content.size - 1, blank)
    },
  })],
})
