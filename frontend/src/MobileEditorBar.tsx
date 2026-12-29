import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COLORS_DEFAULT } from '@blocknote/core'
import { SuggestionMenu } from '@blocknote/core/extensions'
import {
  FormattingToolbar, SuggestionMenuWrapper, useEditorFocus, useEditorState,
  useExtension, useExtensionState, useVirtualKeyboard,
  type DefaultReactSuggestionItem, type SuggestionMenuProps,
} from '@blocknote/react'
import {
  ArrowDown, ArrowUp, CaseSensitive, ChevronDown, ChevronUp, GripVertical, IndentDecrease,
  IndentIncrease, Keyboard, KeyboardOff, Palette, Plus, Redo2, Trash2, Undo2,
} from 'lucide-react'
import type { PageEditor } from './Editor'
import { restoreTextCursor } from './pageBlocks'

type Panel = 'format' | 'block' | 'colors'
type Command = DefaultReactSuggestionItem

function InsertOptions({ items, selectedIndex, onItemClick, loadingState }: SuggestionMenuProps<Command>) {
  const selected = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex, items.length])
  if (!items.length) return <p role="status">{loadingState === 'loaded' ? 'No matching blocks' : 'Loading blocks…'}</p>
  return <div className="block-grid" id="bn-suggestion-menu" role="listbox" aria-label="Insert block">
    {items.map((item, i) => <button type="button" role="option" key={item.title}
      id={'bn-suggestion-menu-item-' + i} aria-selected={i === selectedIndex}
      ref={i === selectedIndex ? selected : null} onClick={() => onItemClick?.(item)}>
      {item.icon}{item.title}
    </button>)}
  </div>
}

// Older browsers need the same single Tab stop and arrow navigation as focusgroup.
function toolbarKeys(row: HTMLDivElement | null) {
  if (!row || 'focusGroup' in HTMLElement.prototype) return
  const buttons = Array.from(row.querySelectorAll('button'))
  function select(button: EventTarget | null) {
    buttons.forEach(item => { item.tabIndex = item === button ? 0 : -1 })
  }
  select(buttons[0])
  const onFocus = (event: FocusEvent) => select(event.target)
  row.addEventListener('focusin', onFocus)
  row.onkeydown = event => {
    const i = buttons.indexOf(event.target as HTMLButtonElement)
    const last = buttons.length - 1
    const keys: Record<string, number> = {
      ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last,
    }
    if (!Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    buttons[keys[event.key]].focus()
  }
  return () => {
    row.removeEventListener('focusin', onFocus)
    row.onkeydown = null
  }
}

export default function MobileEditorBar({ editor, commands }: {
  editor: PageEditor
  commands: (query: string) => Promise<Command[]>
}) {
  // BlockNote publishes the visual viewport dimensions used by the workspace.
  const keyboard = useVirtualKeyboard()
  const focused = useEditorFocus({ includeEditorUI: true })
  const menu = useExtension(SuggestionMenu)
  const slash = useExtensionState(SuggestionMenu, {
    selector: state => state?.show && state.triggerCharacter === '/' ? state.query : undefined,
  })
  const [tools, setTools] = useState<Panel | null>(null)
  const inserting = slash !== undefined
  const panel = inserting ? 'insert' : tools
  const blockActions = panel === 'block' || panel === 'colors'
  const { block, prevBlock, nextBlock, parentBlock, selected } = useEditorState({
    editor,
    selector: () => ({ ...editor.getTextCursorPosition(), selected: !!editor.getSelectedText() }),
  })

  useEffect(() => {
    menu.addSuggestionMenu({ triggerCharacter: '/' })
    return () => menu.removeSuggestionMenu('/')
  }, [menu])

  const selecting = selected && focused
  const [wasSelecting, setWasSelecting] = useState(false)
  if (selecting !== wasSelecting) {
    setWasSelecting(selecting)
    setTools(selecting ? 'format' : null)
  }

  useEffect(() => {
    function dismiss(event: Event) {
      if (event.target instanceof Element && !event.target.closest('.mobile-editor-bar')) setTools(null)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setTools(null)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  const target = `.bn-block-outer[data-id="${CSS.escape(block.id)}"]`
  useLayoutEffect(() => {
    if (!blockActions) return
    editor.domElement?.querySelector(target)?.scrollIntoView({ block: 'nearest' })
  }, [editor, target, blockActions, prevBlock?.id, parentBlock?.id])

  useLayoutEffect(() => {
    const scroll = editor.domElement?.closest<HTMLElement>('.page-scroll')
    if (!scroll) return
    function revealCursor() {
      if (!scroll || !editor.isFocused()) return
      const bounds = scroll.getBoundingClientRect()
      const cursor = editor.prosemirrorView.coordsAtPos(editor.prosemirrorState.selection.head)
      if (cursor.bottom > bounds.bottom - 12) scroll.scrollTop += cursor.bottom - bounds.bottom + 12
      else if (cursor.top < bounds.top + 12) scroll.scrollTop += cursor.top - bounds.top - 12
    }
    const observer = new ResizeObserver(revealCursor)
    observer.observe(scroll)
    return () => observer.disconnect()
  }, [editor])

  function toggle(next: Panel | null) {
    if (inserting) menu.closeMenu()
    setTools(next === panel ? null : next)
  }

  function insert() {
    if (inserting) return toggle(null)
    setTools(null)
    const target = Array.isArray(block.content) && !block.content.length
      ? block : editor.insertBlocks([{ type: 'paragraph' }], block, 'after')[0]
    editor.setTextCursorPosition(target)
    menu.openSuggestionMenu('/')
  }

  function editBlocks(action: () => void) {
    action()
    editor.transact(restoreTextCursor)
  }

  function header(key: 'headerRows' | 'headerCols') {
    if (block.type !== 'table') return
    const enabled = !!block.content[key]
    return <button type="button" aria-pressed={enabled} onClick={() => {
      editor.updateBlock(block, { content: { ...block.content, [key]: enabled ? undefined : 1 } })
    }}>{key === 'headerRows' ? 'Header row' : 'Header column'}</button>
  }

  function palette(key: 'textColor' | 'backgroundColor', label: string) {
    if (!(key in block.props)) return
    const value = (block.props as Record<string, unknown>)[key]
    return <fieldset>
      <legend>{label}</legend>
      {['default', ...Object.keys(COLORS_DEFAULT)].map(color => {
        const swatch = COLORS_DEFAULT[color]
        return <button type="button" key={color} aria-label={label + ' ' + color}
          aria-pressed={color === value} onClick={() => editor.updateBlock(block, { props: { [key]: color } })}>
          <span style={key === 'textColor' ? { color: swatch?.text } : { background: swatch?.background }}>A</span>
        </button>
      })}
    </fieldset>
  }

  const keyboardAction = panel ? 'Collapse controls' : keyboard ? 'Hide keyboard' : 'Edit page'
  return <div className="editor-controls" onMouseDown={event => {
    // Keep the editor selection and virtual keyboard intact on a button tap.
    if (event.target instanceof Element && event.target.closest('button')) event.preventDefault()
  }}>
    <div className="editor-tools" role="toolbar" aria-label="Page editing" ref={toolbarKeys}
      {...{ focusgroup: 'toolbar wrap' }}>
      <button type="button" title="Add block" aria-label="Add block" aria-expanded={inserting}
        onClick={insert}><Plus /></button>
      <button type="button" title="Format text" aria-label="Format text" aria-expanded={panel === 'format'}
        aria-disabled={block.content === undefined} onClick={() => {
          if (block.content !== undefined) toggle('format')
        }}><CaseSensitive /></button>
      <button type="button" title="Block actions" aria-label="Block actions" aria-expanded={blockActions}
        onClick={() => toggle('block')}><GripVertical /></button>
      <span role="separator" aria-orientation="vertical" />
      <button type="button" title="Undo" aria-label="Undo" onClick={() => editBlocks(() => editor.undo())}><Undo2 /></button>
      <button type="button" title="Redo" aria-label="Redo" onClick={() => editBlocks(() => editor.redo())}><Redo2 /></button>
      <button type="button" title={keyboardAction} aria-label={keyboardAction}
        onClick={() => {
          if (panel) toggle(null)
          else if (keyboard && document.activeElement instanceof HTMLElement) document.activeElement.blur()
          else editor.focus()
        }}>{panel ? <ChevronDown /> : keyboard ? <KeyboardOff /> : <Keyboard />}</button>
    </div>
    {blockActions && <style>{`${target} { outline: 2px solid #5681ac; border-radius: .3rem; }`}</style>}
    {panel && <div className="editor-panel" key={panel}>
      {inserting && <SuggestionMenuWrapper query={slash} getItems={commands}
        suggestionMenuComponent={InsertOptions} closeMenu={menu.closeMenu} clearQuery={menu.clearQuery}
        onItemClick={item => item.onItemClick()} />}
      {panel === 'format' && <FormattingToolbar />}
      {panel === 'colors' && <>
        {palette('textColor', 'Text color')}
        {palette('backgroundColor', 'Background color')}
      </>}
      {panel === 'block' && <>
        <div className="block-target">
          <button type="button" disabled={!prevBlock} aria-label="Previous block" title="Previous block"
            onClick={() => prevBlock && editor.setTextCursorPosition(prevBlock)}><ChevronUp /></button>
          <span>{block.type.replace(/[A-Z]/g, letter => ' ' + letter.toLowerCase())}</span>
          <button type="button" disabled={!nextBlock} aria-label="Next block" title="Next block"
            onClick={() => nextBlock && editor.setTextCursorPosition(nextBlock)}><ChevronDown /></button>
        </div>
        <div className="block-grid">
          <button type="button" disabled={!prevBlock && !parentBlock} onClick={() => editor.moveBlocksUp()}>
            <ArrowUp /> Move up</button>
          <button type="button" disabled={!nextBlock && !parentBlock} onClick={() => editor.moveBlocksDown()}>
            <ArrowDown /> Move down</button>
          <button type="button" disabled={!editor.canNestBlock()} onClick={() => editor.nestBlock()}>
            <IndentIncrease /> Indent</button>
          <button type="button" disabled={!editor.canUnnestBlock()} onClick={() => editor.unnestBlock()}>
            <IndentDecrease /> Outdent</button>
          {header('headerRows')}{header('headerCols')}
          {('textColor' in block.props || 'backgroundColor' in block.props) &&
            <button type="button" onClick={() => toggle('colors')}><Palette /> Colors</button>}
          <button type="button" className="danger" onClick={() => {
            editBlocks(() => editor.removeBlocks(editor.getSelection()?.blocks ?? [block]))
            setTools(null)
          }}><Trash2 /> Delete</button>
        </div>
      </>}
    </div>}
  </div>
}
