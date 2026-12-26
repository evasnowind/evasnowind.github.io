'use strict';

// GitHub Pages serves static files: keep the former listing URLs as HTML redirects.
hexo.extend.generator.register('legacy_blog_pagination', function (locals) {
  const config = this.config;
  const index = config.index_generator || {};
  if (String(index.path || '').replace(/^\/+|\/+$/g, '') !== 'blog' || !index.per_page) return [];
  const oldDir = config.pagination_dir || 'page';
  const newDir = index.pagination_dir || oldDir;
  const root = config.root || '/';
  const total = Math.ceil(locals.posts.length / index.per_page);
  return Array.from({ length: Math.max(0, total - 1) }, (_, offset) => {
    const page = offset + 2;
    const target = `${root}blog/${newDir}/${page}/`;
    return {
      path: `${oldDir}/${page}/index.html`,
      data: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}"><title>页面已移动</title></head><body><p>页面已移动，<a href="${target}">前往博客第 ${page} 页</a>。</p></body></html>`
    };
  });
});
