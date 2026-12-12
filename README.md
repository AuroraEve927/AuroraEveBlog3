# AuroraEve 的小屋

[新版首页](https://blog.auroraeve.com/) · [Blog3 旧版](https://blog.auroraeve.com/classic/) · [早期博客](https://betablog.auroraeve.com/)

Blog4 延续 Hexo 7 和 AnZhiYu 主题。源码分支为 `feat/auroraeve-blog4`，从 Blog3 的 `e6bb4ce` 创建。新版沿用站点根目录和原文章地址。每个旧版页面都能通过顶栏回到对应的新版页面，切换时保留查询参数和章节锚点。

## 本地运行

在项目根目录运行以下命令。此次发布使用 Node.js 24 和 npm 锁文件。

```powershell
npm ci
npm run clean
npm run build
npm test
npm run test:browser
npm run test:journeys
npm run server
```

打开 [本地首页](http://localhost:4000/) 或 [本地旧版](http://localhost:4000/classic/)。构建和预览不需要原 Blog3 文件夹、服务器或 Git 凭据。

`npm test` 扫描生成的站内地址、版本切换、文章索引、相册与首页。浏览器测试会临时启动本地静态服务，阻断第三方请求，在桌面和手机尺寸下操作真实网页。Windows 默认使用 Edge，其他平台默认使用 Chrome。可通过 `BROWSER_CHANNEL` 指定已安装的 Chromium 系浏览器。用 Playwright 安装了配套引擎时，设置 `BROWSER_ENGINE=webkit` 或 `BROWSER_ENGINE=firefox` 可复跑两组测试。Firefox 的窄屏测试使用触摸和视口模拟。设置 `SITE_URL` 后可对在线站点做同样的交互检查，浏览器会正常校验证书。

```powershell
$env:SITE_URL = 'https://blog.auroraeve.com/'
npm run test:browser
npm run test:journeys
Remove-Item Env:SITE_URL
```

`npm run test:journeys` 在站内模拟键盘、触屏、分页、筛选、相册、灯箱降级、二维码、复制和音频失败恢复。它拦截所有站外请求和写请求，模拟剪贴板，不发送评论、分享或播放音乐。正式发布后还需用正常网络检查第三方服务。

## 日常维护

- 在 `source/_posts/` 添加文章。请明确填写发布日期，并保持已发布的文件名，以便旧链接继续工作。
- 在 `_config.anzhiyu.yml` 的 `home_top` 中设置首页标语、快捷入口和推荐文章。推荐使用文章文件名作为 `slug`。
- 在 `source/_data/journal.yml` 中维护封面、短文和「沿途拾光」的照片。每篇文章的摘要、阅读版式和同名章节的显示名称在 `source/_data/reading.yml` 中维护。图片放在 `source/images/home/`。完整年度相册仍由 `source/_data/album.yml` 管理。
- 长文章的阅读位置保存在当前浏览器的 `auroraeve:last-read`。首页只显示最近一篇未读完的文章。点击右侧关闭按钮可删除记录，阅读到底后也会清除该条记录。
- 点击搜索框或按 `/`、`Ctrl+K`、`⌘K`。输入「塞尔达」或「Zelda」，点击沙漏或按回车即可打开 1998 风格搜索。复古搜索从最早的文章开始，只列有旧版页面的文章。按 Esc 返回现代搜索，再按一次关闭。
- 核心样式、交互脚本和首页图片由本站提供。评论仍连接原 Twikoo 服务，音乐和访问统计也保留原有外部服务。外部服务不可用时仍能浏览文章、搜索和切换版本。

## 专题与相册

- 「点亮星空」的入口在首页推荐图和相册页。用 `journal.yml` 的 `sky` 段选片，`original` 逐字对应 `album.yml` 的作品名。日期和跳转位置由年册数据得到，浏览器只在访客主动打开时请求这一组大图。
- 新建年度合集时，同时更新 `source/_data/album.yml` 和对应年份的页面目录。日常与风景选集按已有题名选片，规则在 `scripts/collections.js`。年册原图和站内缩略图分开，保留源照片链接。
- 影单与网址收藏继续在 `source/movies/index.md`、`source/STARS/index.md` 编写，原生链接随 HTML 输出。栏目筛选在切页后自动绑定。修改状态分组或旧章节名时，保留旧锚点的映射。
- 博客更新记录在 `source/oldabout/index.md`。`/oldabout/oldindex.html` 为历史存稿。网站配置的作者、关于页昵称与历史自述可分别维护。
- 照片文件与更新说明见[图片和发布检查](docs/site-maintenance.md)。

## 旧版和素材

`tools/blog3.json.br` 保存发布仓库 `13db889` 中的网页、样式、脚本和索引，以及原文的更新时间。共 160 个历史页面，包含 68 篇文章。`scripts/classic.js` 在构建时调整站内路径、添加「返回新版」入口，并为旧版设置指向原网址的规范链接和禁止重复收录标记。旧版沿用原页面结构，搜索和评论适配新路径。新文章尚无对应的历史页面时，「旧版」会打开旧版首页。

日常发布无需重新生成快照。若要核对原始数据，可在含有上述两个历史提交的源码仓库和发布仓库上运行 `node tools/freeze-blog3.cjs .deploy_git`。此命令会重新写入快照文件。

首页的摄影作品来自原相册，文章封面来自原文章和相册。[骑行插画的生成说明](docs/illustration.md) 记录了创作方式。Blog3 中缺失的 9 张照片和 9 张教程截图已从早期博客的相应文章找回，按原路径提供了网页副本。

## 发布和回退

GitHub 上的源码仓库与服务器上的静态发布仓库相互独立。前者保留开发分支，后者的 `master` 投递到站点目录。仅将测试通过的 `public/` 内容提交到发布仓库。服务器上的证书、验证文件和登录凭据均不随网站发布。

本次发布沿用原发布提交作为父提交，使用普通 Git 推送。需要回退时可在独立的发布仓库用 `git revert` 撤销对应发布提交，检查生成的差异后推送。不要在源码仓库中执行站点回退操作。
