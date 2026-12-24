import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: false,
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', priority: 3, test: /node_modules\/(react|react-dom|scheduler)\// },
            { name: 'prosemirror', priority: 2, test: /node_modules\/(prosemirror-|@tiptap\/)/ },
            { name: 'editor-ui', test: /node_modules\/(@mantine|@floating-ui)\// },
          ],
        },
      },
    },
  },
})
