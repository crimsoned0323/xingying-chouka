# 星影抽卡

[直接游玩星影抽卡](https://xingying-chouka.pages.dev/) · [旧版 GitHub Pages 入口](https://crimsoned0323.github.io/xingying-chouka/) · [GitHub 仓库](https://github.com/crimsoned0323/xingying-chouka)

一个可直接在浏览器中游玩的卡片收藏小游戏。无需注册游戏账号，进度保存在各自浏览器。

- 3980 位人物档案，非裸露人物肖像。
- 93 个主题卡包，包含厂牌、名字、年代与荣誉等。
- 59 个成就系列、253 个领奖阶段。
- 卡包撕封、稀有登场、重复卡星尘、卡包保留与收藏。

直接打开 `index.html` 即可本地游玩。主要分享入口使用 Cloudflare Pages，旧版 GitHub Pages 仍可使用。

## 发布

GitHub 仓库地址名使用 `xingying-chouka`，中文项目名为“星影抽卡”。

首次发布时，在仓库 Settings → Pages 中将 Source 设为 GitHub Actions。之后推送到 `main` 会自动检查网页资源并部署；最终网址以 Pages 页面及发布任务的实际结果为准。

### Cloudflare Pages

运行 `node build-pages.cjs`，将生成的 `.pages-dist` 目录作为 Pages 发布目录。构建会把人物数据库拆成顺序加载的脚本，每个文件小于 25 MiB，并核对全部数据、肖像和入口资源。原始本地游戏与 GitHub Pages 文件保持不变。

可运行 `node build-pages.cjs --verify` 复查发布目录。通过 Cloudflare 官方 Wrangler 登录后，使用 `wrangler pages deploy .pages-dist --project-name xingying-chouka --branch main` 发布；最终项目名和网址以 Cloudflare 的实际发布结果为准。不要将仓库根目录直接上传，也不要上传账号配置、令牌或个人存档。

Cloudflare 首次发布已完成，正式网址为 https://xingying-chouka.pages.dev/ 。GitHub 推送仍只自动更新 GitHub Pages，更新 Cloudflare 时需重新构建并发布。

## 存档

本地文件与线上网址各自保存进度。迁移时，在游戏设置中导出存档，再到新网址导入。分享网址不会分享自己的收藏进度。

## 内容与来源

人物资料及肖像的原始来源、署名与权利状态保留在数据文件中。第三方肖像与资料的权利归原权利人，不代表人物为本项目背书，也不将这些图片授予开源许可。

