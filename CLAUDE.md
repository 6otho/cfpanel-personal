[根目录](../../CLAUDE.md) > [scripts](../) > **CFPanel**

# CFPanel - Cloudflare 管理面板

## 模块职责

Cloudflare 全功能管理面板，提供 Workers/Pages 用量监控、域名与 DNS 管理、SSL/TLS 配置、防火墙规则、缓存清除、流量分析，以及多种尺寸的主屏幕/锁屏小组件。支持多账号管理与切换。

## 入口与启动

- **App 入口**：`index.tsx` -- 启动 Navigation 页面（`page/index.tsx` 主视图）
- **小组件入口**：`widget.tsx` -- 根据 `Widget.family` 分发到不同尺寸的组件
- **App Intent**：`app_intents.tsx` -- 注册 `ReloadIntent` 用于小组件刷新

## 对外接口

### Cloudflare API 封装 (`util/api.ts`)

`API` 类封装了完整的 Cloudflare REST + GraphQL API：

| 分类 | 方法 | 说明 |
|------|------|------|
| 账号 | `loadAccounts`, `switchToAccount`, `saveAccount`, `removeAccount` | 多账号管理，Keychain 持久化 |
| 用量 | `getUsage`, `getWorkerStatus` | Workers/Pages 请求数（GraphQL） |
| Workers | `getWorkersList`, `getWorkerDetail`, `getWorkerCode`, `updateWorkerCode`, `createWorker`, `deleteWorker` | CRUD + 代码编辑 |
| 域名 | `getZones`, `createZone` | 域名列表 / 新增站点（`POST /zones`，交由 Cloudflare 管理） |
| 自定义域名 | `getCustomDomains`, `attachWorkerCustomDomain`, `attachPagesCustomDomain`, `detachCustomDomain` | Worker / Pages 绑定自定义域名（两套接口归一） |
| DNS | `getDnsRecords`, `createDnsRecord`, `updateDnsRecord`, `deleteDnsRecord` | DNS 记录 CRUD |
| Page Rules | `getPageRules`, `createPageRule`, `updatePageRule`, `deletePageRule` | 页面规则 CRUD |
| SSL/TLS | `getSslSetting`, `updateSslSetting`, `getCertificatePacks` | SSL 模式与证书 |
| 缓存 | `purgeAllCache`, `purgeFileCache` | 清除缓存 |
| 防火墙 | `getFirewallRules`, `createFirewallRule`, `updateFirewallRule`, `deleteFirewallRule` | 防火墙规则 CRUD |
| 分析 | `getZoneAnalytics` | 域名流量统计（GraphQL） |
| 分析 | `getWorkerAnalytics`, `getPagesAnalytics` | Worker/Pages 请求时间序列（GraphQL） |
| Pages 部署 | `getPagesDeployments`, `createPagesDeployment` | Pages 部署历史与文件上传部署 |

### 数据类型

`util/api.ts` 导出接口：`AccountInfo`, `ZoneInfo`, `DnsRecord`, `DnsRecordInput`, `WorkerInfo`, `CustomDomainInfo`, `PageRule`, `PageRuleInput`, `SslSetting`, `CertificatePack`, `FirewallRule`, `FirewallRuleInput`, `AnalyticsData`, `WorkerAnalyticsPoint`, `WorkerAnalyticsSummary`, `PagesDeployment`

### 新增域名（交由 Cloudflare 管理）

`createZone(name, type = "full")` → `POST /zones`，body 带 `account.id`（**多账号下不带会建到默认账号**）。
创建后 zone 是 `pending`，必须到注册商处把 NS 改成返回的 `name_servers` 才会激活——
`page/domains-list.tsx` 创建成功后会把 NS 弹出来并支持一键复制，这步不能省。

### 自定义域名绑定

Cloudflare 对 Worker 和 Pages 用的是**两套接口**，`getCustomDomains(name, isPages)` 把它们归一成 `CustomDomainInfo`：

| | Worker | Pages |
|---|---|---|
| 列出 | `GET /accounts/{acct}/workers/domains?service={name}` | `GET /accounts/{acct}/pages/projects/{name}/domains` |
| 绑定 | `PUT /accounts/{acct}/workers/domains`（body 含 `hostname` / `service` / `zone_id`） | `POST .../domains`（body 只有 `name`） |
| 解绑 | `DELETE .../workers/domains/{domain_id}`（不可变 ID） | `DELETE .../domains/{domain_name}`（按域名） |

`CustomDomainInfo.source` 记录来源，解绑时据此选接口——**Worker 用 `id`、Pages 用 `hostname`，弄反会 404**。

**Worker 绑定必须带 `zone_id`**，由 `util/domain.ts` 的 `matchZoneForHostname()` 从 `getZones()` 里定位：
取**最长**后缀匹配，账号里同时有 `example.com` 和 `dev.example.com` 时，`a.dev.example.com` 必须归到后者，
否则会把域名绑到错误的站点上。找不到归属站点时在发请求前就拦下（Pages 不需要 zone，只给提示）。

## 关键依赖与配置

- **外部 API**：Cloudflare REST API v4 + GraphQL (`api.cloudflare.com`)
- **认证**：Bearer Token 或 X-Auth-Email + X-Auth-Key
- **存储**：`Keychain` 存账号列表和活跃账号 ID；`Storage` 存小组件缓存
- **远程更新**：`script.json` 配置了 `remoteResource`（GitHub raw URL + 自动更新间隔 600s）

## 数据模型

- 多账号信息存储在 `Keychain`（key: `cf_accounts`），JSON 格式的 `AccountInfo[]`
- 小组件缓存存储在 `Storage`（key: `widget_cache_{family}_{param}`）

## 小组件

| 尺寸 | 文件 | 内容 |
|------|------|------|
| accessoryCircular | `widget/circular.tsx` | Workers 用量环形图 |
| accessoryRectangular | `widget/rectangular.tsx` | Workers/Pages 用量条 |
| systemSmall | `widget/small.tsx` | 用量概览 / 域名状态(param=zones) |
| systemMedium | `widget/large.tsx` / `widget/traffic.tsx` / `widget/zone-status.tsx` | 详细用量 / 域名流量 / 域名状态 |
| systemLarge/ExtraLarge | `widget/large.tsx` | 完整用量+Worker状态 |

## 页面结构

| 页面 | 文件 | 说明 |
|------|------|------|
| 主页 | `page/index.tsx` | Workers/Pages 用量仪表盘+管理入口 |
| 设置 | `page/setting.tsx` | 多账号配置与切换 |
| 域名列表 | `page/domains-list.tsx` | Cloudflare 域名列表 + 新增域名（右上「添加」） |
| 域名详情 | `page/zone-detail.tsx` | 单域名管理入口 |
| DNS 记录 | `page/dns-records.tsx` | DNS 记录 CRUD |
| Workers 列表 | `page/workers-list.tsx` | Workers 脚本列表 |
| Worker 详情 | `page/worker-detail.tsx` | Worker 代码查看/编辑，「域名」入口进自定义域名 |
| 自定义域名 | `page/custom-domains.tsx` | Worker / Pages 自定义域名绑定、解绑与状态查看 |
| 页面规则 | `page/page-rules.tsx` | Page Rules 管理 |
| SSL/TLS | `page/ssl-tls.tsx` | SSL 模式与证书 |
| 防火墙 | `page/firewall.tsx` | 防火墙规则管理 |
| 缓存 | `page/cache.tsx` | 缓存清除 |
| 请求分析 | `page/worker-analytics.tsx` | Workers/Pages 请求趋势图、错误分析、状态码分布 |
| 部署管理 | `page/pages-deploy.tsx` | Pages 文件上传部署、部署历史 |

## 测试与质量

- `tests/cfpanel-custom-domain.regression.mjs`（仓库根用 `node` 运行，需 `node_modules/.bin` 在 PATH 上）：
  覆盖主机名清洗（协议 / 路径 / 端口 / 尾点 / 大小写）、格式校验（通配符、连字符位置、单段长度）、
  zone 最长后缀匹配与标签边界；并静态断言 api.ts 里四个新接口的 URL / method、
  以及页面在 Worker 找不到 zone 时会拦下请求。离线跑，不触碰 Cloudflare API。
- 其余界面与真机行为仍靠在 Scripting App 中手动验证。

## 相关文件清单

```
scripts/CFPanel/
  index.tsx              # App 入口
  widget.tsx             # 小组件分发入口
  app_intents.tsx        # ReloadIntent
  script.json            # 脚本元数据 + 远程更新配置
  page/
    index.tsx            # 主页
    setting.tsx          # 设置页
    domains-list.tsx     # 域名列表
    zone-detail.tsx      # 域名详情
    dns-records.tsx      # DNS 管理
    workers-list.tsx     # Workers 列表
    worker-detail.tsx    # Worker 详情
    custom-domains.tsx   # 自定义域名绑定 / 解绑
    page-rules.tsx       # 页面规则
    ssl-tls.tsx          # SSL/TLS
    firewall.tsx         # 防火墙
    cache.tsx            # 缓存
    worker-analytics.tsx # 请求分析面板
    pages-deploy.tsx     # Pages 部署管理
  util/
    api.ts               # Cloudflare API 封装（核心）
    const.ts             # 常量（品牌色）
    domain.ts            # 主机名清洗 / 校验 / zone 归属（纯逻辑，有回归测试）
    format.ts            # 格式化工具
    dns-export.ts        # DNS 导出
    dns-import.ts        # DNS 导入
  widget/
    circular.tsx         # 锁屏圆形组件
    rectangular.tsx      # 锁屏矩形组件
    small.tsx            # 小号组件
    small.v0.tsx         # 小号组件 v0
    large.tsx            # 大号组件
    zone-status.tsx      # 域名状态组件
    traffic.tsx          # 流量分析组件
```

## 变更记录 (Changelog)

| 日期 | 操作 | 说明 |
|------|------|------|
| 2026-03-30 | 初始化 | 首次生成模块文档 |
| 2026-04-11 | 新增 | 请求分析面板(worker-analytics.tsx) + Pages 部署管理(pages-deploy.tsx) + 相关 API |
| 2026-08-14 | 新增 | 新增域名（交由 Cloudflare 管理）：`api.createZone()`（`POST /zones`，body 带 `account.id`），入口在域名列表右上「添加」；创建后弹出 NS 并支持复制 |
| 2026-08-14 | 新增 | 绑定自定义域名：`util/api.ts` 加 `getCustomDomains` / `attachWorkerCustomDomain` / `attachPagesCustomDomain` / `detachCustomDomain`（Worker 与 Pages 两套接口归一为 `CustomDomainInfo`），新增纯逻辑层 `util/domain.ts`（主机名清洗、格式校验、zone 最长后缀匹配）与页面 `page/custom-domains.tsx`，入口挂在 Worker 详情页新增的「域名」Section；新增 `tests/cfpanel-custom-domain.regression.mjs` |
| 2026-06-11 | 修复 | Pages 上传部署成功但访问 404：① 资产哈希算法由 SHA-256 改为 Cloudflare 要求的 BLAKE3(base64(内容)+扩展名) 取前 32 hex（新增 `util/blake3.ts` 纯 TS 实现）；② 修正 `upsert-hashes` 调用时机——必须在创建部署「之前」提交资产哈希，否则边缘节点无法解析资产仍会 404；③ `upsert-hashes` 失败改为抛错以暴露问题 |
