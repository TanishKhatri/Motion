import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BlockNoteSchema, filterSuggestionItems } from '@blocknote/core'
import { BlockNoteView } from '@blocknote/mantine'
import {
  createReactBlockSpec, getDefaultReactSlashMenuItems, RenderInPortalElement, SuggestionMenuController,
  UIModeContext, useCreateBlockNote,
} from '@blocknote/react'
import { FilePlus2, X } from 'lucide-react'
import '@blocknote/mantine/style.css'
import './Editor.css'
import landscape from './assets/lakeside.webp'
import { PageLabel } from './Navigation'
import MobileEditorBar from './MobileEditorBar'
import { initialBlocks } from './pageBlocks'
import { trailingParagraph } from './trailingParagraph'
import type { Changes, Page } from './usePages'

const Subpages = createContext<Pick<Props, 'subpages' | 'navigate'> | null>(null)
const subpage = createReactBlockSpec({
  type: 'subpage',
  propSchema: { pageId: { default: '' }, backgroundColor: { default: 'default' }, textColor: { default: 'default' } },
  content: 'none',
}, {
  render: function Subpage({ block }) {
    const { subpages, navigate } = useContext(Subpages)!
    const page = subpages.find(p => p.id === block.props.pageId)
    if (!page) return <span>Page unavailable</span>
    return <a className="subpage-link" href={'#' + page.id} draggable={false} contentEditable={false}
      onClick={e => {
        e.preventDefault()
        navigate(page.id, e.ctrlKey || e.metaKey)
      }}>
      <PageLabel page={page} />
    </a>
  },
})
const schema = BlockNoteSchema.create()
  .except({ blockSpecs: ['audio', 'video', 'image', 'file'] })
  .extend({ blockSpecs: { subpage: subpage() } })
export type Content = (typeof schema.Block)[]
export type PageEditor = typeof schema.BlockNoteEditor

type Props = {
  page: Page
  editorBar: HTMLDivElement | null
  change: (changes: Changes) => void
  chooseIcon: () => void
  subpages: Page[]
  navigate: (id: string, separate?: boolean) => void
  addChild: (insert: (pageId: string) => void) => void
  setTrashed: (id: string, trashed: boolean) => void
}

export default function Editor({ page, editorBar, change, chooseIcon, subpages, navigate, addChild, setTrashed }: Props) {
  const title = useRef<HTMLTextAreaElement>(null)
  const linked = useRef(new Set(subpages.filter(p => !p.trashed).map(p => p.id)))
  const [initialContent] = useState(() => initialBlocks(page.content, subpages))
  const editor = useCreateBlockNote({
    schema,
    sideMenu: { hoverMargin: 96 },
    initialContent,
    trailingBlock: false,
    extensions: [trailingParagraph],
    domAttributes: { editor: { 'aria-label': 'Page content' } },
    links: {
      isValidLink: (href: string) => /^(https?:\/\/|mailto:|tel:)/i.test(href) && URL.canParse(href),
      HTMLAttributes: { rel: 'noopener noreferrer' },
    },
  })

  function insertPage() {
    const anchor = editor.getTextCursorPosition().block.id
    addChild(pageId => {
      const block = editor.getBlock(anchor)
      if (!block || !editor.domElement) return
      const link = { type: 'subpage' as const, props: { pageId } }
      if (Array.isArray(block.content) && !block.content.length) editor.updateBlock(block, link)
      else editor.insertBlocks([link], block, 'after')
    })
  }

  async function commands(query: string) {
    return filterSuggestionItems([
      ...getDefaultReactSlashMenuItems(editor),
      {
        title: 'Page', aliases: ['subpage'], group: 'Workspace', icon: <FilePlus2 size={18} />,
        subtext: 'Create a subpage here', onItemClick: insertPage,
      },
    ], query)
  }

  function saveDocument() {
    const next = new Set<string>()
    editor.forEachBlock(block => {
      if (block.type === 'subpage') next.add(block.props.pageId)
      return true
    })
    // Only a link removed from this document can trash its child. Moving a
    // block keeps its link, and undoing the deletion restores the page.
    for (const child of subpages) {
      const present = next.has(child.id)
      if (linked.current.has(child.id) !== present && child.trashed === present) {
        setTrashed(child.id, !present)
      }
    }
    linked.current = next
    change({ content: editor.document })
  }

  useEffect(() => {
    // A child can also be trashed from the sidebar while its parent is open.
    const trashed = new Set(subpages.filter(p => p.trashed && linked.current.has(p.id)).map(p => p.id))
    if (!trashed.size) return
    const removed: Content = []
    editor.forEachBlock(block => {
      if (block.type === 'subpage' && trashed.has(block.props.pageId)) removed.push(block)
      return true
    })
    for (const block of removed) editor.replaceBlocks([block], block.children)
  }, [editor, subpages])

  useLayoutEffect(() => {
    const field = title.current!
    function resize() {
      field.style.height = 'auto'
      field.style.height = field.scrollHeight + 'px'
    }
    const observer = new ResizeObserver(resize)
    observer.observe(field)
    resize()
    return () => observer.disconnect()
  }, [page.title])

  return <>
    {page.cover && <div className="page-cover">
      <img src={landscape} alt="" />
      <button onClick={() => change({ cover: false })}><X size={14} /> Remove cover</button>
    </div>}
    <div className="document">
      <div className="page-heading">
        {page.icon && <button aria-label="Change page icon" className="page-icon" onClick={chooseIcon}>{page.icon}</button>}
        <textarea ref={title} rows={1} aria-label="Page title" placeholder="Untitled" maxLength={200}
          autoFocus={!page.title && !page.content.length} value={page.title}
          onChange={e => change({ title: e.target.value.replace(/[\r\n]+/g, ' ') })}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault()
              // A node selection would replace a leading subpage on the next keystroke.
              const firstLine = editor.document.find(block => Array.isArray(block.content))
              if (firstLine) editor.setTextCursorPosition(firstLine, 'start')
              editor.focus()
            }
          }} />
      </div>
      <Subpages value={{ subpages, navigate }}>
        <BlockNoteView editor={editor} theme="light" slashMenu={false} onChange={saveDocument}
          sideMenu={!editorBar} formattingToolbar={!editorBar}>
          {editorBar ? <RenderInPortalElement target={editorBar}>
            <UIModeContext value="mobile">
              <MobileEditorBar editor={editor} commands={commands} />
            </UIModeContext>
          </RenderInPortalElement> : <SuggestionMenuController triggerCharacter="/" getItems={commands} />}
        </BlockNoteView>
      </Subpages>
    </div>
  </>
}
