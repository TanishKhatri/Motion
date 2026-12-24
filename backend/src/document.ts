import { z } from 'zod'

// Match the blocks enabled in Editor.tsx. Store JSON, never HTML.
const text = z.string().refine(value => !value.includes('\0'))
const color = z.string().regex(/^[a-zA-Z0-9#-]{1,32}$/)
const styledText = z.strictObject({
  type: z.literal('text'),
  text,
  styles: z.strictObject({
    bold: z.boolean(), italic: z.boolean(), underline: z.boolean(), strike: z.boolean(),
    code: z.boolean(), textColor: color, backgroundColor: color,
  }).partial(),
})
const inline = z.array(z.union([styledText, z.strictObject({
  type: z.literal('link'),
  href: z.url({ protocol: /^(https?|mailto|tel)$/ }).max(4096),
  content: z.array(styledText),
})]))
const appearance = {
  backgroundColor: color, textColor: color, textAlignment: z.enum(['left', 'center', 'right', 'justify']),
}
const cell = z.strictObject({
  type: z.literal('tableCell'),
  content: inline,
  props: z.strictObject({
    ...appearance, colspan: z.int().min(1).max(1000), rowspan: z.int().min(1).max(1000),
  }).partial(),
})
const table = z.strictObject({
  type: z.literal('tableContent'),
  columnWidths: z.array(z.number().nullable()),
  headerRows: z.int().nonnegative().optional(),
  headerCols: z.int().nonnegative().optional(),
  rows: z.array(z.strictObject({ cells: z.array(cell) })).min(1),
})
const block = z.strictObject({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  type: z.enum(['paragraph', 'heading', 'bulletListItem', 'numberedListItem', 'checkListItem',
    'toggleListItem', 'quote', 'codeBlock', 'divider', 'table']),
  props: z.strictObject({
    ...appearance, checked: z.boolean(), level: z.int().min(1).max(6), isToggleable: z.boolean(),
    start: z.int(), language: text.max(100),
  }).partial(),
  content: z.union([inline, table]).optional(),
  children: z.array(z.unknown()),
})
// A subpage block records placement only. Its name, icon and parent come from
// the owner's page tree, so pasting a block cannot move or grant access to a page.
const pageBlock = z.discriminatedUnion('type', [block, block.extend({
  type: z.literal('subpage'),
  props: z.strictObject({ pageId: z.uuid(), backgroundColor: color.optional(), textColor: color.optional() }),
  content: z.undefined().optional(),
})])

function validBlocks(blocks: unknown[], depth = 0): boolean {
  if (depth > 64) return false
  return blocks.every(value => {
    const result = pageBlock.safeParse(value)
    if (!result.success) return false
    const { type, content, children } = result.data
    if (!validBlocks(children, depth + 1)) return false
    if (type === 'divider' || type === 'subpage') return content === undefined
    if (type === 'table') return !!content && !Array.isArray(content)
    return Array.isArray(content)
  })
}

export const pageFields = z.strictObject({
  title: text.max(200),
  parentId: z.uuid().toLowerCase().nullable(),
  icon: text.max(32).nullable(),
  content: z.array(z.unknown()).refine(blocks => validBlocks(blocks)),
  cover: z.boolean(),
}).partial()

export const pageChanges = pageFields.extend({
  favorite: z.boolean().optional(),
  trashed: z.boolean().optional(),
  revision: z.int().positive(),
}).refine(data => Object.keys(data).length > 1)
