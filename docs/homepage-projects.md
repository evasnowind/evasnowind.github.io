# 云上城堡与博客子项目

站点根路径由 `source/index.md`、`layouts/home-portal.njk` 和 `source/css/home-portal.css` 生成。首页插画沿用第 26 套的原图，作为独立文件保存在 `source/images/skycastle.webp`。最新三篇文章取自 Hexo。文章列表位于 `/blog/`，旧的 `/page/N/` 跳转至 `/blog/page/N/`，原文链接保持不变。

| 页面 | 公开路径 | 构建方式 |
| --- | --- | --- |
| 雪中世界 | `/snowy-realm/` | Hexo 构建前，按图志文件清单同步至 `source/snowy-realm/` |
| 首页在线式预览 | `/homepage-preview-collection/` | Hexo 构建后，在 `public/` 中生成独立的作品集目录，按需加载各套设计 |

## 首次上线及以后的更新

1. 先将博客的首页、同步脚本和 `.github/workflows/deploy.yml` 一起推到博客仓库的 `master`。首次发布会读取 `idea-incubator/master` 中已有的两个项目。核对站点根目录、博客分页、地图和作品集。
2. 再将 `idea-incubator/.github/workflows/notify-blog-atlas.yml` 的改动推到该仓库的 `master`。只改工作流本身不会触发项目更新通知。
3. 后续推送到该分支的 `atlas-of-the-snowy-realm/**` 或 `homepage-preview-collection/**` 变更会发送 `blog-projects-updated`，博客重新拉取两个项目并统一构建发布。博客仍接受原来的 `atlas-updated` 通知。博客的 `Deploy Hexo to GitHub Pages` 也可手动运行。

沿用私有仓库中的 `BLOG_DEPLOY_DISPATCH_TOKEN` 和博客中的 `ATLAS_REPO_READ_TOKEN`。若未触发，先看私有仓库通知任务，再检查博客部署任务及授权是否过期。不要把密钥写入代码或日志。

## 更新作品集

发布输入是目录版的 `index.html`、`designs.json`、`designs/*.html` 和所需的 `assets/`。如果修改了生成模板、内嵌脚本或文章快照，在作品集目录运行 `python3 -X utf8 -B generate.py` 并同时提交生成结果。仅修改单文件离线包 `preview.html` 不会改变目录版。新增资源类型时检查 `tools/sync-homepages.mjs` 的资源清单。

仅发布网站所需的静态文件。设计页面的文字、图片、脚本及搜索页内嵌的 11 篇文章快照均对访客可见。发布不会把私有仓库的其他项目、生成脚本、说明文档或整个离线包复制进作品集。

## 本地联调

假设两个仓库同级，在装好依赖的博客根目录执行以下命令。构建仅写入本地，调试结束用 Ctrl+C 停止服务。

```sh
node tools/sync-atlas.mjs ../idea-incubator/atlas-of-the-snowy-realm source/snowy-realm
npm run build
node tools/sync-homepages.mjs ../idea-incubator/homepage-preview-collection
python3 -m http.server 43216 --bind 127.0.0.1 --directory public
```

打开 <http://127.0.0.1:43216/>，再检查 [第 26 套预览](http://127.0.0.1:43216/homepage-preview-collection/?design=26-castle&mode=desktop) 和 [旧分页跳转](http://127.0.0.1:43216/page/2/)。
