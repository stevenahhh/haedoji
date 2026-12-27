import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  /** Relative, so the app also runs below a path such as /haedoji/. */
  base: './',
  plugins: [svelte()],
})
