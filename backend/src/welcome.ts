import { randomUUID } from 'node:crypto'

function block(type: string, text: string, props = {}) {
  return {
    id: randomUUID(), type, props, children: [],
    content: [{ type: 'text', text, styles: {} }],
  }
}

export function welcomePage(ownerId: string) {
  return {
    ownerId,
    icon: '👋',
    title: 'Getting started',
    cover: true,
    content: [
      block('paragraph', 'Welcome to Motion! This is your first page. Click anywhere in the text to make it your own.'),
      block('heading', 'Try it out', { level: 2 }),
      block('checkListItem', 'Check this box to finish your first task.'),
      block('checkListItem', 'Select some text to make it bold or add a link.'),
      block('checkListItem', 'Type / on an empty line to insert a heading, list, or table.'),
      block('heading', 'Make room for ideas', { level: 2 }),
      block('bulletListItem', 'Use New page in the sidebar to start a fresh note.'),
      block('bulletListItem', 'Add a subpage to keep related notes together.'),
      block('bulletListItem', 'Star a page to pin it to Favorites.'),
    ],
  }
}
