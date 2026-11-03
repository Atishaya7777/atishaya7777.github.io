import { defineConfig, passthroughImageService } from 'astro/config';
import tailwind from "@astrojs/tailwind";
import react from "@astrojs/react";

import sitemap from "@astrojs/sitemap";

function headingText(node) {
  return (node.children ?? []).map((child) => {
    if (child.type === 'text') return child.value;
    if (child.type === 'element') return headingText(child);
    return '';
  }).join('');
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}

/** Adds a hoverable § link on each h2, as on a long essay. */
function rehypeSectionAnchors() {
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'element' && node.tagName === 'h2') {
      node.properties ??= {};
      if (!node.properties.id) {
        const slug = slugify(headingText(node));
        if (slug) node.properties.id = slug;
      }
      if (node.properties.id) {
        node.children.push({
          type: 'element',
          tagName: 'a',
          properties: {
            className: ['anchor'],
            href: `#${node.properties.id}`,
            ariaLabel: 'Section link',
          },
          children: [{ type: 'text', value: '§' }],
        });
      }
    }
    for (const child of node.children ?? []) walk(child);
  };
  return (tree) => walk(tree);
}

// https://astro.build/config
export default defineConfig({
  markdown: {
    rehypePlugins: [rehypeSectionAnchors],
  },
  integrations: [
    tailwind(),
    react(),
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
  site: `https://atishaya7777.github.io`,
  output: 'static',
  outDir: './dist',
  image: {
    service: passthroughImageService()
  },
  build: {
    assets: 'astro'
  }
});
