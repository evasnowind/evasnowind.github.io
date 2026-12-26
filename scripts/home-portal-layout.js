'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Register the homepage layout without changing the npm-managed NexT theme.
hexo.extend.filter.register('before_generate', function () {
  const layout = path.join(this.base_dir, 'layouts/home-portal.njk');
  this.theme.setView('home-portal.njk', fs.readFileSync(layout, 'utf8'));
});
