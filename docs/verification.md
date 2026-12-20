# 构建与发布

使用说明：[English](../README.md) · [简体中文](README.zh-CN.md)。

## 构建与调试

使用 Node.js 24.22.2（24.x LTS）和 npm，在仓库根目录运行。依赖版本由 `package-lock.json` 锁定；首次安装使用 `npm ci --ignore-scripts`。

```sh
npm run typecheck
npm run lint
npm test
```

`npm test` 编译一次，运行核心算法和真实 Git 集成检查，不需要 GUI。构建会清理 `out/` 并从共享图标定义生成 SVG。

| 命令 | 用途 |
| --- | --- |
| `npm run test:integration` | 单独运行 Git 集成检查；已包含在 `npm test` 中 |
| `npm run test:host` | 真实 VS Code 宿主检查 |
| `npm run test:ui` | 原生 Notebook 行标记、编辑、导航、滚动、分屏与主题检查 |
| `npm run benchmark` | 测量大型 Notebook 和连续编辑的分析耗时 |
| `npm run package` | 在 `output/packages/` 生成本地 VSIX |
| `npm run test:vsix` | 对实际安装包运行宿主检查 |

打包同时生成 `.vsix.sha256`。安装检查会验证校验文件，并逐文件核对已安装的运行时、媒体和 diff 依赖与当前构建一致。CI 只构建一次 VSIX，再让最低支持版和稳定版检查使用同一包。

宿主、UI 和 VSIX 检查共用 `scripts/testing/run.cjs`。Git 夹具位于 `tests/gitFixture.ts`。Linux UI 截图需要中文和 emoji 字体；Ubuntu 可安装 `fonts-noto-cjk` 与 `fonts-noto-color-emoji`。也可用 `FONTCONFIG_FILE` 指向隔离的字体配置，测试不会修改使用者的字体设置。

F5 选择 `Jupyter Notebook Git Marks` 启动产品。演示文件为 `demo/demo.ipynb`。宿主和 UI 检查会创建临时 Git 仓库及独立 VS Code 用户目录。Linux 无显示环境需要 Xvfb 和 Openbox。默认使用 manifest 声明的最低 VS Code 版本；可通过 `VSCODE_VERSION=stable` 检查稳定版，或通过 `VSCODE_EXECUTABLE` 指定已有可执行文件。

## 发布到 Marketplace

Publisher 为 `StevenYang0316-5274`，扩展名为 `notebook-git-gutter`。在 [Marketplace 管理页](https://marketplace.visualstudio.com/manage) 使用拥有该 publisher 发布权限的 Microsoft 账户操作。

更新已发布扩展时，运行 `npm version patch --no-git-tag-version`，再运行 `npm run package` 和 `npm run test:vsix`。在管理页打开现有扩展条目并上传通过检查的 VSIX。只有首次创建扩展时才选择 `New extension → Visual Studio Code`。

命令行上传可使用 `npx --no-install vsce publish --packagePath ./output/packages/notebook-git-gutter-VERSION.vsix`，将 `VERSION` 替换为实际包版本。该命令会上传扩展；构建与测试脚本不会发布。认证方式见 [官方发布文档](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)。
