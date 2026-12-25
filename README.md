# 萌宠消消乐

马卡龙风格的萌系三消小游戏。在 8×8 棋盘上滑动或点选相邻小动物进行交换，三个相同即可消除。支持关卡模式、休闲模式、条纹 / 爱心炸弹 / 彩虹星星组合技、5 大主题章节共 100 关，以及萌宠小屋养成。

本仓库是可独立部署的 **React + Vite + TypeScript** 网页应用，资源使用相对路径，可同时部署到 **Vercel** 根域名和 **GitHub Pages** 子路径。

## 本地运行

需要 Node.js 20 或更高版本。

```bash
npm install
npm run dev
```

浏览器打开终端里提示的本地地址即可游玩。生产构建：

```bash
npm run build
npm run preview
```

## 部署到 Vercel

1. 将本仓库导入 [Vercel](https://vercel.com/)。
2. Framework Preset 选择 **Vite**。
3. Build Command 使用 `npm run build`，Output Directory 使用 `dist`。
4. 部署完成后即可通过 Vercel 分配的域名访问。

也可以在项目根目录执行：

```bash
npx vercel
```

## 部署到 GitHub Pages

仓库已包含 `.github/workflows/deploy.yml`。推送到 `main` 分支后，GitHub Actions 会自动构建并发布到 GitHub Pages。

首次使用时，请在仓库 **Settings → Pages** 中将 Source 设为 **GitHub Actions**。

发布成功后，访问地址类似：

```text
https://<用户名>.github.io/mengchong-match3/
```

由于 `vite.config.ts` 中设置了 `base: "./"`，无论站点挂在根域名还是 `/mengchong-match3/` 子路径，脚本、样式和图标都能正确加载。

## 玩法摘要

- 滑动或点选相邻的两只小动物交换，三个相同即可消除。
- 四个连成一线生成条纹小动物，可消除一整行或一整列。
- L / T 形生成爱心炸弹，炸掉周围 3×3。
- 五个连成一线生成彩虹星星，和任意小动物交换可清除该种类的全部。
- 两只特殊小动物互换会触发组合技。
- 进度、星级、休闲最高分、音效偏好、双模式棋盘和萌宠小屋数据会自动保存在本地。
- 右上角可开关音效；首次打开时会有轻巧的开声提示。
- 通关可获得小鱼干与金币，用来投喂萌宠、购买家具和收集稀有萌宠。
- 萌宠小屋升级为 2.5D 房间：日夜光影、萌宠自主走动、家具互动、三阶段外形与主题切换。
- 棋盘下方有陪玩舞台、技能充能条，以及小锤子 / 洗牌 / 魔法棒 / 萌宠技能 / 幸运礼盒。
- 冒险地图改为蜿蜒小路，每 5 关有宝箱，每 20 关是主题挑战。
- 每日任务支持完成提示、红点、一键领取和限定装扮立即穿戴；旧版 `mengchong-match3:save:v3` 存档会平滑迁移。
- 达成关卡目标后会立刻保存通关进度与基础奖励，剩余步数奖励动画期间刷新也不会丢失星级或重复领奖。
