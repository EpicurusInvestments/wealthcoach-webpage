// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Dominio de la landing; Base.astro lo usa para la URL canónica y la og:image absolutas.
  site: 'https://www.mywealthcoach.io',
  output: 'static',
});
