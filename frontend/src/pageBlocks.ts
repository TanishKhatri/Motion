import { NodeSelection, Selection, type Transaction } from 'prosemirror-state'
import type { Content } from './Editor'
import type { Page } from './usePages'

// Deleting a block or redoing that edit can select an adjacent subpage.
// Put the caret in text so the next keystroke won't replace the link.
export function restoreTextCursor(tr: Transaction) {
  if (!(tr.selection instanceof NodeSelection)) return
  const caret = Selection.findFrom(tr.selection.$to, 1, true) ??
    Selection.findFrom(tr.selection.$from, -1, true)
  if (caret) tr.setSelection(caret)
}

// The page tree owns the relationship. The document only stores where the link goes.
// Keep any indented text when a child moves away or a document is duplicated.
export function filterSubpages(blocks: Content, keep: (id: string) => boolean): Content {
  return blocks.flatMap(block => {
    const visible = block.type !== 'subpage' || keep(block.props.pageId)
    const children = filterSubpages(block.children, keep)
    return visible ? [{ ...block, children }] : children
  })
}

export function initialBlocks(content: Content, subpages: Page[]) {
  const missing = new Set(subpages.filter(p => !p.trashed).map(p => p.id))
  const blocks = filterSubpages(content, id => missing.delete(id))
  const last = blocks.at(-1)
  const tail = last?.type === 'paragraph' && !last.content.length && !last.children.length
    ? blocks.pop()! : { type: 'paragraph' as const }

  // Older documents and pages created from the sidebar have no saved positions yet.
  const links = [...missing].map(pageId => ({ type: 'subpage' as const, props: { pageId } }))
  return [...blocks, ...links, tail]
}
