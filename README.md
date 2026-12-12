# 星影抽卡

[直接游玩星影抽卡](https://xingying-chouka.pages.dev/) · [旧版 GitHub Pages 入口](https://crimsoned0323.github.io/xingying-chouka/) · [GitHub 仓库](https://github.com/crimsoned0323/xingying-chouka)

一个可直接在浏览器中游玩的卡片收藏小游戏。无需注册游戏账号，进度保存在各自浏览器。

- 3980 条来源档案，合并已核实的新旧艺名后为 3977 位独立人物，使用非裸露人物肖像。
- 93 个主题卡包，包含厂牌、名字、年代与荣誉等。
- 59 个成就系列、253 个领奖阶段。
- 卡包撕封、稀有登场、重复卡星尘、卡包保留与收藏。

直接打开 `index.html` 即可本地游玩。主要分享入口使用 Cloudflare Pages；旧 GitHub Pages 首页提供旧存档导出和新站入口。

## 发布

GitHub 仓库地址名使用 `xingying-chouka`，中文项目名为“星影抽卡”。

首次发布时，在仓库 Settings → Pages 中将 Source 设为 GitHub Actions。之后推送到 `main` 会自动检查网页资源并部署；最终网址以 Pages 页面及发布任务的实际结果为准。

### Cloudflare Pages

运行 `node build-pages.cjs`，将生成的 `.pages-dist` 目录作为 Pages 发布目录。构建会把人物数据库拆成顺序加载的脚本，每个文件小于 25 MiB，并核对全部数据、肖像和入口资源；同时加入服务端访问限制和已打开页面的状态检查。本地游戏不使用在线访问限制。

可运行 `node build-pages.cjs --verify` 复查发布目录。通过 Cloudflare 官方 Wrangler 登录后，使用 `wrangler pages deploy .pages-dist --project-name xingying-chouka --branch main` 发布；最终项目名和网址以 Cloudflare 的实际发布结果为准。不要将仓库根目录直接上传，也不要上传账号配置、令牌或个人存档。

Cloudflare 首次发布已完成，正式网址为 https://xingying-chouka.pages.dev/ 。GitHub 推送仍只自动更新 GitHub Pages，更新 Cloudflare 时需重新构建并发布。

### 访问轮次

线上版每轮接纳 100 个不同浏览器标识，第 100 个首次访问触发 24 小时暂停。重复刷新不累计，暂停期间不会延长恢复时间；到期自动开放并清零，同一浏览器在新一轮重新计数。标识使用第一方 Cookie，不收集 IP、邮箱或浏览器指纹；清除 Cookie、隐私窗口或更换设备会另计。

计数由单个 SQLite Durable Object 持久化并原子更新；前端不能自行重置。新请求立即受限制，已打开的页面每两分钟及回到前台时同步暂停状态。历史下载的本地副本不受在线限制。上线前先用 `wrangler deploy --config visitor-gate/wrangler.jsonc` 发布计数服务，再发布 Pages。更新服务不更换 `production-v1` 对象名或删除存储，以免清空当前轮次。

运行 `node visitor-gate/gate.test.mjs` 验证并发、刷新、重启持久化及连续轮次（需要带有 `node:sqlite` 的 Node 版本）。不要在正式域名模拟 100 个浏览器测试，否则会真实触发暂停。

## 2026-12-12 更新

- 图鉴使用按需加载的 360px 缩略图，人物卡与登场使用最高 960px 宽的 WebP；保留原始图片与来源，加载失败可回退。3832 张原图约 193 MB，整套缩略图约 20 MB；不是每次打开都会下载全部图片。
- 手机卡牌采用纵向浏览，不启用触摸左右换卡；二级卡牌收藏按钮位于左上角，大图不显示来源脚注。
- 普通抽取初始概率为 N 62.5%、R 25%、SR 10%、SSR 2%、UR 0.5%；等级成长上限分别为 55%、25%、15%、4%、1%。保底另算，LV50 的 UR 包保留。
- 成就每阶段奖励 1 张：低中阶基础包，高阶 SR 保底包。免费补给间隔 3 分钟，市场货架 8 分钟刷新；已有奖励和库存不回收。
- 全部 30 位 UR、56 位 SSR 默认照片已更新；铃村爱里、山手梨爱、新村朱里暂保留原审核图，未用来源或画面不确定的候选替换。
- 用户指定的四张图片已设为默认；水菜丽、二叶惠麻、树花凛新增 SR「重口女神」收藏属性。

需要重新生成轻量图片时，安装 Python Pillow 后运行 `python optimize-images.py`，再构建和发布。该步骤只生成展示副本，不改动审核原图。

## 存档迁移

本地文件与线上网址各自保存进度。迁移时，在游戏设置中导出存档，再到新网址导入。分享网址不会分享自己的收藏进度。

## 内容与来源

人物资料及肖像的原始来源、署名与权利状态保留在数据文件中。第三方肖像与资料的权利归原权利人，不代表人物为本项目背书，也不将这些图片授予开源许可。

