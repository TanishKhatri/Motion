import { useLayoutEffect, useRef } from 'react'
import { BlockNoteSchema, filterSuggestionItems } from '@blocknote/core'
import { BlockNoteView } from '@blocknote/mantine'
import { getDefaultReactSlashMenuItems, SuggestionMenuController, useCreateBlockNote } from '@blocknote/react'
import { FilePlus2, Image, Smile, X } from 'lucide-react'
import '@blocknote/mantine/style.css'
import './Editor.css'
import landscape from './assets/lakeside.webp'
import type { Changes, Page } from './usePages'

const schema = BlockNoteSchema.create().except({ blockSpecs: ['audio', 'video', 'image', 'file'] })
export type Content = (typeof schema.Block)[]

type Props = {
  page: Page
  change: (changes: Changes) => void
  chooseIcon: () => void
  addChild: () => void
}

export default function Editor({ page, change, chooseIcon, addChild }: Props) {
  const title = useRef<HTMLTextAreaElement>(null)
  const editor = useCreateBlockNote({
    schema,
    initialContent: page.content.length ? page.content : undefined,
    domAttributes: { editor: { 'aria-label': 'Page content' } },
    links: {
      isValidLink: (href: string) => /^(https?:\/\/|mailto:|tel:)/i.test(href) && URL.canParse(href),
      HTMLAttributes: { rel: 'noopener noreferrer' },
    },
  })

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
        <div className="page-tools">
          {!page.icon && <button onClick={chooseIcon}><Smile size={15} /> Add icon</button>}
          {!page.cover && <button onClick={() => change({ cover: true })}><Image size={15} /> Add cover</button>}
        </div>
        <textarea ref={title} rows={1} aria-label="Page title" placeholder="Untitled" maxLength={200}
          autoFocus={!page.title && !page.content.length} value={page.title}
          onChange={e => change({ title: e.target.value.replace(/[\r\n]+/g, ' ') })}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault()
              editor.setTextCursorPosition(editor.document[0], 'start')
              editor.focus()
            }
          }} />
      </div>
      <BlockNoteView editor={editor} theme="light" slashMenu={false}
        onChange={() => change({ content: editor.document })}>
        <SuggestionMenuController triggerCharacter="/" getItems={async query => filterSuggestionItems([
          ...getDefaultReactSlashMenuItems(editor),
          {
            title: 'Page', aliases: ['subpage'], group: 'Workspace', icon: <FilePlus2 size={18} />,
            subtext: 'Create a subpage here', onItemClick: addChild,
          },
        ], query)} />
      </BlockNoteView>
    </div>
  </>
}
