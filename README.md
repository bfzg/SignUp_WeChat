# 赛事报名微信小程序

基于 `UniApp (Vue3) + TailwindCSS + uniCloud` 的微信小程序，用于体育赛事报名、缴费、准考证生成、成绩查询与后台管理。



## 功能特性

- 参赛须知确认（倒计时 + 勾选同意）后进入报名流程
- 报名表单支持必考/选考规则（选考最多 2 项）
- 微信支付与支付结果回调
- 准考证生成与条形码展示
- 管理员后台：报名查询、扫码查询、项目管理、图片管理、手动报名
- 支持赛事图片化展示与多项系统配置

## 技术栈

- `UniApp (Vue3)`
- `TailwindCSS 3.x`
- `Pinia + pinia-plugin-persistedstate`
- `uniCloud`（云函数 + 云数据库）
- `微信支付`

## 目录结构（核心）

```text
.
├── pages/                  # 小程序页面
├── components/             # 公共组件
├── services/               # 业务服务与状态管理
├── static/                 # 静态资源（含 tailwind.css / iconfont）
├── uniCloud-alipay/        # 云函数和数据库 schema（核心后端）
└── docs/                   # 项目文档
```

## 本地开发

### 1) 安装依赖

```bash
npm install
```

### 2) 启动 Tailwind 编译监听

```bash
npm run tailwind
```

### 3) 使用 HBuilderX 运行项目

- 用 HBuilderX 打开项目目录
- 运行到微信开发者工具进行调试
- 绑定并部署 `uniCloud-alipay` 下的云函数与数据库

## 初始化数据

首次部署时，需要在 `sign-events` 表中手动添加两条必考项目数据（`1000米`、`800米`）。  
可直接参考 `docs/项目初始化.md`。

## 配置说明

推荐使用 `uni-config-center` 管理配置，不要在代码中硬编码密钥信息：

- 微信小程序 `appid` / `secret`
- 微信支付 `mchId` / `apiKey`
- 支付回调地址与订阅消息模板 ID

详细配置示例见 `docs/项目初始化.md`。

## 安全说明

- 身份证号在云端加密存储（AES）
- 管理员接口在云函数层做角色校验
- 支付金额由服务端计算，回调做签名校验
- 不信任前端传入角色、金额、关键身份信息

## 开源文档

完整开源说明见：`docs/开源文档.md`

## 许可证

本项目当前采用 `ISC` 协议（见 `package.json`）。如需更换为 `MIT`/`Apache-2.0`，请同步更新许可证文件与说明文档。

## 联系作者

![微信](docs/img/ea7a2f90d56d53fd2df5bd0bc53c28c0.png)

## 页面效果预览

![首页效果](docs/img/Screenshot_2026-04-21-15-39-54-29_e39d2c7de19156b0683cd93e8735f348.jpg)
![页面截图1](docs/img/Screenshot_2026-04-21-15-39-59-89_e39d2c7de19156b0683cd93e8735f348.jpg)
![页面截图2](docs/img/Screenshot_2026-04-21-15-40-13-76_e39d2c7de19156b0683cd93e8735f348.jpg)
![页面截图3](docs/img/Screenshot_2026-04-21-15-40-41-39_e39d2c7de19156b0683cd93e8735f348.jpg)
![页面截图4](docs/img/Screenshot_2026-04-21-15-41-02-51_e39d2c7de19156b0683cd93e8735f348.jpg)