import { FormData, fetch } from "scripting";
import { blake3Hex } from "./blake3";

export const PAGES_DIRECT_UPLOAD_WARNING_BYTES = 32 * 1024 * 1024
export const PAGES_DIRECT_UPLOAD_MAX_BYTES = 100 * 1024 * 1024
const PAGES_ASSET_UPLOAD_BUCKET_BYTES = 25 * 1024 * 1024
const PAGES_ASSET_UPLOAD_BUCKET_FILES = 200

// ---- Interfaces ----

export interface AccountInfo {
  id: string;
  label: string;
  accountId: string;
  accountName?: string;
  email: string;
  token: string;
}

export interface CloudflareAccountOption {
  id: string;
  name: string;
  pagesReadable?: boolean;
  pagesProjectCount?: number;
  pagesError?: string;
}

export interface ZoneInfo {
  id: string;
  name: string;
  status: string;
  paused: boolean;
  type: string;
  name_servers: string[];
  created_on: string;
  modified_on: string;
  plan?: { id: string; name: string; price: number; currency: string; frequency: string };
}

export interface DnsRecord {
  id: string;
  type: string;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  created_on: string;
  modified_on: string;
  priority?: number;
}

export interface DnsRecordInput {
  type: string;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  priority?: number;
}

interface WorkerRoute {
  id: string;
  pattern: string;
  script?: string;
  zone_id: string;
}

export interface WorkerInfo {
  id: string;
  etag?: string;
  created_on?: string;
  modified_on?: string;
  usage_model?: string;
  handlers?: string[];
  uses_functions?: boolean;
  preview_script_name?: string;
  production_script_name?: string;
  subdomain?: string;
  production_branch?: string;
  itemType: "worker" | "pages";
}

export interface WorkerMetadata {
  bindings?: unknown[];
  compatibility_date?: string;
  compatibility_flags?: string[];
  usage_model?: string;
  placement?: Record<string, unknown>;
  limits?: Record<string, unknown>;
  observability?: Record<string, unknown>;
  logpush?: boolean;
  tail_consumers?: unknown[];
  tags?: string[];
  [key: string]: unknown;
}

export interface BindingOption {
  label: string;
  value: string;
  subtitle?: string;
}

export interface KvNamespaceInfo {
  id: string;
  title: string;
  supports_url_encoding?: boolean;
}

export interface KvKeyInfo {
  name: string;
  expiration?: number;
  metadata?: unknown;
}

export interface D1DatabaseInfo {
  uuid: string;
  name: string;
  created_at?: string;
  file_size?: number;
  version?: string;
  num_tables?: number;
}

export interface D1QueryResult {
  success?: boolean;
  meta?: Record<string, unknown>;
  results?: Array<Record<string, unknown>>;
}

export interface R2BucketInfo {
  name: string;
  creation_date?: string;
  location?: string;
  storage_class?: string;
  jurisdiction?: string;
}

export interface TunnelConnectionInfo {
  colo_name?: string;
  id?: string;
  is_pending_reconnect?: boolean;
  opened_at?: string;
  origin_ip?: string;
  client_id?: string;
  version?: string;
}

export interface TunnelInfo {
  id: string;
  name: string;
  status?: string;
  created_at?: string;
  deleted_at?: string;
  remote_config?: boolean;
  config_src?: string;
  connections?: TunnelConnectionInfo[];
}

export interface TunnelConfigurationInfo {
  config?: Record<string, unknown>;
  source?: string;
  version?: number;
}

interface WorkerScriptSettings {
  logpush?: boolean;
  observability?: Record<string, unknown>;
  tags?: string[];
  tail_consumers?: unknown[];
}

interface WorkerSchedule {
  cron?: string;
  created_on?: string;
  modified_on?: string;
}

interface WorkerDomain {
  id?: string;
  hostname?: string;
  service?: string;
  zone_id?: string;
  zone_name?: string;
  environment?: string;
}

/**
 * Worker 与 Pages 的自定义域名在 Cloudflare 是两套接口，字段也不一样，
 * 这里归一成同一个结构给界面用，`source` 标明它是从哪套接口来的（删除时要走对应的接口）。
 */
export interface CustomDomainInfo {
  /** Worker 域名用不可变 ID 删除；Pages 域名用域名本身删除 */
  id: string;
  hostname: string;
  source: "worker" | "pages";
  status?: string;
  zone_id?: string;
  zone_name?: string;
  environment?: string;
  certificate_authority?: string;
  created_on?: string;
}

export interface PagesDeploymentConfig {
  env_vars?: Record<string, unknown>;
  kv_namespaces?: Record<string, unknown>;
  d1_databases?: Record<string, unknown>;
  r2_buckets?: Record<string, unknown>;
  services?: Record<string, unknown>;
  compatibility_date?: string;
  compatibility_flags?: string[];
  usage_model?: string;
  placement?: Record<string, unknown>;
  limits?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PagesProjectDetail extends WorkerInfo {
  name?: string;
  deployment_configs?: {
    preview?: PagesDeploymentConfig;
    production?: PagesDeploymentConfig;
  };
}

export interface PagesProjectCreateInput {
  name: string;
  production_branch: string;
}
export interface PageRule {
  id: string;
  targets: PageRuleTarget[];
  actions: PageRuleAction[];
  priority: number;
  status: string;
  created_on: string;
  modified_on: string;
}

export interface PageRuleTarget {
  target: string;
  constraint: { operator: string; value: string };
}

export interface PageRuleAction {
  id: string;
  value?: any;
}

export interface PageRuleInput {
  targets: PageRuleTarget[];
  actions: PageRuleAction[];
  priority: number;
  status: string;
}

export interface SslSetting {
  id: string;
  value: string;
  editable: boolean;
  modified_on: string;
}

export interface CertificatePack {
  id: string;
  type: string;
  hosts: string[];
  status: string;
  validity_days: number;
  certificate_authority: string;
}

export interface FirewallRule {
  id: string;
  description: string;
  action: string;
  filter: { id: string; expression: string; paused: boolean };
  priority?: number;
  paused: boolean;
  created_on: string;
  modified_on: string;
}

export interface FirewallRuleInput {
  description: string;
  action: string;
  filter: { expression: string; paused?: boolean };
  priority?: number;
  paused?: boolean;
}

export interface AnalyticsData {
  requests: number;
  cachedRequests: number;
  bandwidth: number;
  cachedBandwidth: number;
  threats: number;
  pageViews: number;
  uniqueVisitors: number;
  statusMap: { status: number; count: number }[];
}

export interface WorkerAnalyticsPoint {
  datetime: string;
  requests: number;
  errors: number;
  subrequests: number;
  cpuTimeP50: number;
  cpuTimeP99: number;
  wallTime: number;
  statusMap: { status: string; count: number }[];
}

export interface WorkerAnalyticsSummary {
  points: WorkerAnalyticsPoint[];
  totalRequests: number;
  totalErrors: number;
  totalSubrequests: number;
  avgCpuTime: number;
  errorRate: number;
  statusMap: { status: string; count: number }[];
}

export interface PagesUploadFile {
  filePath: string;
  relativePath: string;
}

export interface PagesDeployment {
  id: string;
  url?: string;
  environment?: string;
  created_on?: string;
  modified_on?: string;
  production_branch?: string;
  deployment_trigger?: {
    type?: string;
    metadata?: {
      branch?: string;
      commit_message?: string;
      commit_hash?: string;
    };
  };
  latest_stage?: {
    name?: string;
    status?: string;
    started_on?: string;
    ended_on?: string;
  };
  stages?: Array<{
    name?: string;
    status?: string;
    started_on?: string;
    ended_on?: string;
  }>;
  aliases?: string[];
  is_skipped?: boolean;
  source?: {
    type?: string;
  };
}

interface PagesUploadEntry {
  filePath: string
  relativePath: string
  contentType: string
  size: number
  hash: string
}

// ---- API Class ----

class API {
  private KEY = "setting";
  private ACCOUNTS_KEY = "cf_accounts";
  private ACTIVE_KEY = "cf_active_account";
  private workersListWarnings: string[] = [];

  private base_url = "https://api.cloudflare.com";
  accountId = "";
  email = "";
  token = "";
  all = 0;
  planName = "";
  private accounts: AccountInfo[] = [];
  private activeAccountId = "";

  constructor() {
    this.loadAccounts();
  }

  private async jsonFetch(url: string, init?: any): Promise<any> {
    const r = await fetch(url, init);
    const text = await r.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`请求失败 (HTTP ${r.status})，API 返回非 JSON 响应`);
    }
  }

  private normalizeAnalyticsStatus(status: unknown): string {
    if (typeof status !== "string") return "unknown";
    const normalized = status.trim();
    return normalized || "unknown";
  }

  private toAnalyticsStatusMap(statusAcc: Record<string, number>): Array<{ status: string; count: number }> {
    return Object.entries(statusAcc)
      .map(([status, count]) => ({ status, count: count as number }))
      .sort((a, b) => b.count - a.count);
  }

  private aggregateInvocationAnalytics(raw: any[], groupBy: string): WorkerAnalyticsSummary {
    const pointMap = new Map<string, {
      point: WorkerAnalyticsPoint;
      statusAcc: Record<string, number>;
      cpuWeightedSum: number;
      cpuWeight: number;
    }>();
    const totalStatusAcc: Record<string, number> = {};

    let totalRequests = 0;
    let totalErrors = 0;
    let totalSubrequests = 0;
    let cpuTimeSum = 0;
    let cpuTimeWeight = 0;

    for (const item of raw) {
      const dt: string = item?.dimensions?.[groupBy] || "";
      if (!dt) continue;

      const status = this.normalizeAnalyticsStatus(item?.dimensions?.status);
      const requests: number = item?.sum?.requests || 0;
      const errors: number = item?.sum?.errors || 0;
      const subrequests: number = item?.sum?.subrequests || 0;
      const cpuTimeP50: number = item?.quantiles?.cpuTimeP50 || 0;
      const cpuTimeP99: number = item?.quantiles?.cpuTimeP99 || 0;

      let entry = pointMap.get(dt);
      if (!entry) {
        entry = {
          point: {
            datetime: dt,
            requests: 0,
            errors: 0,
            subrequests: 0,
            cpuTimeP50: 0,
            cpuTimeP99: 0,
            wallTime: 0,
            statusMap: [],
          },
          statusAcc: {},
          cpuWeightedSum: 0,
          cpuWeight: 0,
        };
        pointMap.set(dt, entry);
      }

      entry.point.requests += requests;
      entry.point.errors += errors;
      entry.point.subrequests += subrequests;
      entry.point.cpuTimeP99 = Math.max(entry.point.cpuTimeP99, cpuTimeP99);

      entry.statusAcc[status] = (entry.statusAcc[status] || 0) + requests;
      totalStatusAcc[status] = (totalStatusAcc[status] || 0) + requests;

      totalRequests += requests;
      totalErrors += errors;
      totalSubrequests += subrequests;

      if (cpuTimeP50 > 0) {
        const weight = requests > 0 ? requests : 1;
        entry.cpuWeightedSum += cpuTimeP50 * weight;
        entry.cpuWeight += weight;
        cpuTimeSum += cpuTimeP50 * weight;
        cpuTimeWeight += weight;
      }
    }

    const points = Array.from(pointMap.values())
      .map((entry) => ({
        ...entry.point,
        cpuTimeP50: entry.cpuWeight > 0 ? entry.cpuWeightedSum / entry.cpuWeight : 0,
        statusMap: this.toAnalyticsStatusMap(entry.statusAcc),
      }))
      .sort((a, b) => a.datetime.localeCompare(b.datetime));

    const avgCpuTime = cpuTimeWeight > 0 ? cpuTimeSum / cpuTimeWeight : 0;
    const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;

    return {
      points,
      totalRequests,
      totalErrors,
      totalSubrequests,
      avgCpuTime,
      errorRate,
      statusMap: this.toAnalyticsStatusMap(totalStatusAcc),
    };
  }

  private normalizePagesAssetPath(relativePath: string): string {
    const cleaned = (relativePath || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/\/+/g, "/")
      .split("/")
      .filter((segment) => segment && segment !== ".")
      .join("/");

    if (!cleaned) {
      throw new Error("部署文件缺少有效路径");
    }

    if (cleaned.split("/").includes("..")) {
      throw new Error(`部署文件路径非法: ${relativePath}`);
    }

    return "/" + cleaned;
  }

  private guessMimeType(filePath: string): string {
    const normalized = filePath.toLowerCase();
    if (normalized.endsWith(".html")) return "text/html; charset=utf-8";
    if (normalized.endsWith(".css")) return "text/css; charset=utf-8";
    if (normalized.endsWith(".js") || normalized.endsWith("/_worker.js")) return "application/javascript; charset=utf-8";
    if (normalized.endsWith(".mjs")) return "application/javascript; charset=utf-8";
    if (normalized.endsWith(".json")) return "application/json; charset=utf-8";
    if (normalized.endsWith(".xml")) return "application/xml; charset=utf-8";
    if (normalized.endsWith(".txt")) return "text/plain; charset=utf-8";
    if (normalized.endsWith(".svg")) return "image/svg+xml";
    if (normalized.endsWith(".png")) return "image/png";
    if (normalized.endsWith(".jpg") || normalized.endsWith(".jpeg")) return "image/jpeg";
    if (normalized.endsWith(".gif")) return "image/gif";
    if (normalized.endsWith(".webp")) return "image/webp";
    if (normalized.endsWith(".ico")) return "image/x-icon";
    if (normalized.endsWith(".woff")) return "font/woff";
    if (normalized.endsWith(".woff2")) return "font/woff2";
    if (normalized.endsWith(".ttf")) return "font/ttf";
    if (normalized.endsWith(".otf")) return "font/otf";
    if (normalized.endsWith(".wasm")) return "application/wasm";
    if (normalized.endsWith(".pdf")) return "application/pdf";
    return "application/octet-stream";
  }

  private appendMultipartTextPart(body: Data, boundary: string, name: string, value: string): void {
    const textPart = Data.fromRawString(
      [
        `--${boundary}`,
        `Content-Disposition: form-data; name="${name}"`,
        ``,
        value,
        ``,
      ].join("\r\n"),
      "utf-8"
    );

    if (!textPart) {
      throw new Error(`构建 ${name} 表单字段失败`);
    }

    body.append(textPart);
  }

  private appendMultipartFilePart(
    body: Data,
    boundary: string,
    fieldName: string,
    fileName: string,
    contentType: string,
    data: Data
  ): void {
    const safeFieldName = fieldName.replace(/"/g, '\\"');
    const safeFileName = fileName.replace(/"/g, '\\"');
    const header = Data.fromRawString(
      [
        `--${boundary}`,
        `Content-Disposition: form-data; name="${safeFieldName}"; filename="${safeFileName}"`,
        `Content-Type: ${contentType}`,
        ``,
        ``,
      ].join("\r\n"),
      "utf-8"
    );

    if (!header) {
      throw new Error(`构建文件 ${fileName} 的上传头失败`);
    }

    body.append(header);
    body.append(data);

    const ending = Data.fromRawString("\r\n", "utf-8");
    if (!ending) {
      throw new Error(`构建文件 ${fileName} 的分隔符失败`);
    }
    body.append(ending);
  }

  private readFileInChunks(filePath: string, onChunk: (chunk: Data) => void): void {
    const file = FileEntity.openForReading(filePath)
    const chunkSize = 1024 * 1024

    try {
      while (true) {
        const chunk = file.read(chunkSize)
        if (!chunk || chunk.size === 0) break
        onChunk(chunk)
        if (chunk.size < chunkSize) break
      }
    } finally {
      file.close()
    }
  }

  // 计算 Cloudflare Pages Direct Upload 的资产哈希。
  // 算法与 wrangler 一致：BLAKE3(base64(内容) + 扩展名) 的十六进制，取前 32 个字符。
  // 注意：不能用 SHA-256 —— Cloudflare 资产存储按 BLAKE3 内容寻址，哈希不匹配会导致
  // 部署成功但访问 404。
  private computePagesAssetHash(fileData: Data, relativePath: string): string {
    const base64Contents = fileData.toBase64String()
    const extension = this.pagesFileExtension(relativePath)
    const input = Data.fromString(base64Contents + extension, "utf-8")
    if (!input) {
      throw new Error(`无法计算资产哈希: ${relativePath}`)
    }
    const bytes = input.toUint8Array()
    if (!bytes) {
      throw new Error(`无法计算资产哈希: ${relativePath}`)
    }
    return blake3Hex(bytes).slice(0, 32)
  }

  // 取文件扩展名（不含点），语义对齐 Node 的 path.extname：
  // 无扩展名或以点开头的隐藏文件（如 .gitignore）返回空串。
  private pagesFileExtension(path: string): string {
    const slashIndex = path.lastIndexOf("/")
    const base = slashIndex >= 0 ? path.slice(slashIndex + 1) : path
    const dotIndex = base.lastIndexOf(".")
    if (dotIndex <= 0) return ""
    return base.slice(dotIndex + 1)
  }

  private async preparePagesUploadEntries(files: PagesUploadFile[]): Promise<{    entries: PagesUploadEntry[]
    totalBytes: number
  }> {
    const entries: PagesUploadEntry[] = []
    const seenPaths = new Set<string>()
    let totalBytes = 0

    for (const file of files) {
      const relativePath = this.normalizePagesAssetPath(file.relativePath)
      if (seenPaths.has(relativePath)) {
        throw new Error(`检测到重复的部署路径: ${relativePath}`)
      }

      let fileSize = -1
      try {
        const stat = await FileManager.stat(file.filePath)
        if (stat.type === "file") {
          fileSize = stat.size
        }
      } catch {}

      if (fileSize < 0) {
        const data = Data.fromFile(file.filePath)
        if (data) {
          fileSize = data.size
        }
      }

      if (fileSize < 0) {
        continue
      }

      totalBytes += fileSize
      entries.push({
        filePath: file.filePath,
        relativePath,
        contentType: this.guessMimeType(relativePath),
        size: fileSize,
        hash: "",
      })
      seenPaths.add(relativePath)
    }

    if (entries.length === 0) {
      throw new Error("没有找到可部署的有效文件")
    }

    if (totalBytes > PAGES_DIRECT_UPLOAD_MAX_BYTES) {
      const totalMb = (totalBytes / 1024 / 1024).toFixed(1)
      const limitMb = (PAGES_DIRECT_UPLOAD_MAX_BYTES / 1024 / 1024).toFixed(0)
      throw new Error(`本次上传共 ${totalMb} MB，超过直接上传上限 ${limitMb} MB。为避免脚本运行时内存过高，请改用 Wrangler 部署或缩小上传目录。`)
    }

    return { entries, totalBytes }
  }

  private formatCloudflareErrors(response: any, fallback: string): string {
    const errors = Array.isArray(response?.errors) ? response.errors : []
    const messages = errors
      .map((error: any) => {
        const code = error?.code ? `错误 ${error.code}: ` : ""
        return `${code}${error?.message || JSON.stringify(error)}`
      })
      .filter(Boolean)

    return messages.length > 0 ? messages.join("\n") : fallback
  }

  private async getPagesUploadToken(projectName: string): Promise<string> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}/upload-token`,
      { method: "GET", headers: this.getAuthHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "获取 Pages 上传令牌失败"))
    }

    const jwt = response.result?.jwt
    if (!jwt) {
      throw new Error("获取 Pages 上传令牌失败：API 未返回 jwt")
    }
    return jwt
  }

  private async getMissingPagesAssetHashes(jwt: string, hashes: string[]): Promise<Set<string>> {
    const response = await fetch(
      `${this.base_url}/client/v4/pages/assets/check-missing`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({ hashes }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "检查 Pages 资源缓存失败"))
    }

    return new Set(Array.isArray(response.result) ? response.result : [])
  }

  private async uploadPagesAssetBucket(jwt: string, entries: PagesUploadEntry[]): Promise<void> {
    const payload = entries.map((entry) => {
      const data = Data.fromFile(entry.filePath)
      if (!data) {
        throw new Error(`无法读取文件: ${entry.relativePath}`)
      }

      return {
        key: entry.hash,
        value: data.toBase64String(),
        metadata: {
          contentType: entry.contentType,
        },
        base64: true,
      }
    })

    const response = await fetch(
      `${this.base_url}/client/v4/pages/assets/upload`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify(payload),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "上传 Pages 资源失败"))
    }
  }

  private async uploadPagesAssets(jwt: string, entries: PagesUploadEntry[]): Promise<void> {
    if (entries.length === 0) return

    const missingHashes = await this.getMissingPagesAssetHashes(jwt, entries.map((entry) => entry.hash))
    const missingEntries = entries.filter((entry) => missingHashes.has(entry.hash))

    let bucket: PagesUploadEntry[] = []
    let bucketBytes = 0

    async function flushBucket(upload: (items: PagesUploadEntry[]) => Promise<void>) {
      if (bucket.length === 0) return
      const currentBucket = bucket
      bucket = []
      bucketBytes = 0
      await upload(currentBucket)
    }

    for (const entry of missingEntries) {
      if (
        bucket.length > 0
        && (bucketBytes + entry.size > PAGES_ASSET_UPLOAD_BUCKET_BYTES
          || bucket.length >= PAGES_ASSET_UPLOAD_BUCKET_FILES)
      ) {
        await flushBucket((items) => this.uploadPagesAssetBucket(jwt, items))
      }

      bucket.push(entry)
      bucketBytes += entry.size
    }

    await flushBucket((items) => this.uploadPagesAssetBucket(jwt, items))
  }

  private async upsertPagesAssetHashes(jwt: string, hashes: string[]): Promise<void> {
    if (hashes.length === 0) return

    const response = await fetch(
      `${this.base_url}/client/v4/pages/assets/upsert-hashes`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({ hashes }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "提交 Pages 资源哈希失败"))
    }
  }

  private normalizeWorkerScript(scriptContent: string): string {
    return scriptContent
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .replace(/[\u2028\u2029]/g, "\n")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFC]/g, "");
  }

  private looksLikeModuleWorker(scriptContent: string): boolean {
    const normalized = scriptContent
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")

    return /\bimport\s+(?:[\w*\s{},]+\s+from\s+)?["'][^"']+["']/.test(normalized)
      || /\bexport\s+default\b/.test(normalized)
      || /\bexport\s+(?:async\s+)?function\b/.test(normalized)
      || /\bexport\s+(?:const|let|var|class)\b/.test(normalized)
      || /\bexport\s*\{[\s\S]*?\}/.test(normalized)
  }

  // 极简 wrangler.toml 解析：只提取 Pages 高级模式部署需要的少数顶层键
  // （compatibility_date / compatibility_flags / name）。不做完整 TOML 解析，
  // 解析失败时返回空对象，降级而非中断。
  private parseWranglerToml(text: string): {
    name?: string
    compatibility_date?: string
    compatibility_flags?: string[]
  } {
    const result: { name?: string; compatibility_date?: string; compatibility_flags?: string[] } = {}
    if (!text) return result

    const lines = text.replace(/\r\n?/g, "\n").split("\n")
    for (const rawLine of lines) {
      // 去掉行内注释（# 之后），但保留引号内的 #
      const line = rawLine.replace(/^\s+|\s+$/g, "")
      if (!line || line.startsWith("#") || line.startsWith("[")) continue

      const eq = line.indexOf("=")
      if (eq <= 0) continue
      const key = line.slice(0, eq).trim()
      let value = line.slice(eq + 1).trim()
      // 截断未被引号包裹的行内注释
      if (!value.startsWith("\"") && !value.startsWith("'") && !value.startsWith("[")) {
        const hash = value.indexOf("#")
        if (hash >= 0) value = value.slice(0, hash).trim()
      }

      if (key === "name" || key === "compatibility_date") {
        const unquoted = value.replace(/^["']|["']$/g, "")
        if (unquoted) (result as any)[key] = unquoted
      } else if (key === "compatibility_flags") {
        const match = value.match(/^\[(.*)\]$/)
        if (match) {
          const flags = match[1]
            .split(",")
            .map((item) => item.trim().replace(/^["']|["']$/g, ""))
            .filter(Boolean)
          if (flags.length > 0) result.compatibility_flags = flags
        }
      }
    }

    return result
  }

  // 把单文件 _worker.js 序列化成 Pages 部署所需的 `_worker.bundle` 内容。
  // 该字段本身是一个嵌套的 multipart/form-data 文档：metadata 部分声明 main_module，
  // 随后是脚本模块。与 wrangler 的 createUploadWorkerBundleContents 等价。
  private buildPagesWorkerBundle(
    scriptContent: string,
    compat: { compatibility_date?: string; compatibility_flags?: string[] }
  ): { boundary: string; body: Data } {
    const metadata: Record<string, unknown> = { main_module: "worker.js" }
    if (compat.compatibility_date) {
      metadata.compatibility_date = compat.compatibility_date
    }
    if (compat.compatibility_flags && compat.compatibility_flags.length > 0) {
      metadata.compatibility_flags = compat.compatibility_flags
    }
    return this.buildWorkerMultipartBody(this.normalizeWorkerScript(scriptContent), metadata)
  }

  private buildWorkerMultipartBody(
      scriptContent: string,
      metadata?: Record<string, unknown>
    ): { boundary: string; body: Data } {
      const boundary = "----CFPanelBoundary" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
      const nextMetadata: Record<string, unknown> = { ...(metadata || {}) }
      const existingMainModule = typeof nextMetadata.main_module === "string" ? nextMetadata.main_module : ""
      const existingBodyPart = typeof nextMetadata.body_part === "string" ? nextMetadata.body_part : ""
      // 优先尊重现有 Worker 的模式：有 main_module 则为模块化，有 body_part 则为 Service Worker
      // 只有在两者都不存在时才通过代码特征判断
      const shouldUseModule = existingBodyPart
        ? false
        : (!!existingMainModule || this.looksLikeModuleWorker(scriptContent))
      const scriptPartName = shouldUseModule
        ? (existingMainModule || existingBodyPart || "worker.js")
        : (existingBodyPart || existingMainModule || "script")
      const mainModule = shouldUseModule ? scriptPartName : ""
      const scriptContentType = mainModule ? "application/javascript+module" : "application/javascript"

      if (mainModule) {
        nextMetadata.main_module = mainModule
        delete nextMetadata.body_part
      } else {
        delete nextMetadata.main_module
        nextMetadata.body_part = scriptPartName
      }

      const body = [
        `--${boundary}`,
        `Content-Disposition: form-data; name="metadata"; filename="metadata.json"`,
        `Content-Type: application/json`,
        ``,
        JSON.stringify(nextMetadata),
        `--${boundary}`,
        `Content-Disposition: form-data; name="${scriptPartName}"; filename="${scriptPartName}"`,
        `Content-Type: ${scriptContentType}`,
        ``,
        scriptContent,
        `--${boundary}--`,
        ``,
      ].join("\r\n")

      const data = Data.fromRawString(body, "utf-8")
      if (!data) {
        throw new Error("multipart 请求体构建失败")
      }

      return { boundary, body: data }
    }

    private sanitizeWorkerMetadata(settings: Record<string, unknown> | null): Record<string, unknown> {
      const metadata: Record<string, unknown> = {}
      if (!settings) return metadata

      const keysToPreserve: string[] = [
        "main_module",
        "body_part",
        "bindings",
        "compatibility_date",
        "compatibility_flags",
        "usage_model",
        "placement",
        "tail_consumers",
        "limits",
        "observability",
        "logpush",
        "dispatch_namespaces",
        "mtls_certificates",
        "keep_assets",
        "assets",
      ]

      for (const key of keysToPreserve) {
        const value = settings[key]
        if (value !== undefined && value !== null) {
          if (key === "placement") {
            const normalizedPlacement = this.normalizePlacementMetadata(value)
            if (normalizedPlacement) {
              metadata[key] = normalizedPlacement
            }
            continue
          }

          if (key === "limits") {
            const normalizedLimits = this.normalizeWorkerLimits(value)
            if (normalizedLimits) {
              metadata[key] = normalizedLimits
            }
            continue
          }

          metadata[key] = value
        }
      }

      return metadata
    }

    private normalizePlacementMetadata(placement: unknown): Record<string, unknown> | undefined {
      if (!placement || typeof placement !== "object") return undefined

      const source = placement as Record<string, unknown>
      const mode = typeof source.mode === "string" ? source.mode.trim() : ""
      const region = typeof source.region === "string" ? source.region.trim() : ""
      const host = typeof source.host === "string" ? source.host.trim() : ""
      const hostname = typeof source.hostname === "string" ? source.hostname.trim() : ""

      if (mode === "smart") {
        return { mode: "smart" }
      }

      if (region) {
        return { mode: "targeted", target: [{ region }] }
      }

      if (host) {
        return { mode: "targeted", target: [{ host }] }
      }

      if (hostname) {
        return { mode: "targeted", target: [{ hostname }] }
      }

      const target = Array.isArray(source.target) ? source.target[0] : undefined
      if (target && typeof target === "object") {
        const targetRecord = target as Record<string, unknown>
        const targetRegion = typeof targetRecord.region === "string" ? targetRecord.region.trim() : ""
        const targetHost = typeof targetRecord.host === "string" ? targetRecord.host.trim() : ""
        const targetHostname = typeof targetRecord.hostname === "string" ? targetRecord.hostname.trim() : ""

        if (targetRegion) return { mode: "targeted", target: [{ region: targetRegion }] }
        if (targetHost) return { mode: "targeted", target: [{ host: targetHost }] }
        if (targetHostname) return { mode: "targeted", target: [{ hostname: targetHostname }] }
      }

      return undefined
    }

    private normalizeWorkerLimits(limits: unknown): Record<string, unknown> | undefined {
      if (!limits || typeof limits !== "object") return undefined

      const nextLimits = { ...(limits as Record<string, unknown>) }
      const cpuMs = nextLimits.cpu_ms
      if (cpuMs !== undefined) {
        const numericCpuMs = typeof cpuMs === "number" ? cpuMs : Number(cpuMs)
        if (Number.isFinite(numericCpuMs)) {
          nextLimits.cpu_ms = numericCpuMs
        } else {
          delete nextLimits.cpu_ms
        }
      }

      return Object.keys(nextLimits).length > 0 ? nextLimits : undefined
    }

    private sanitizeWorkerScriptSettings(settings: Record<string, unknown> | null): WorkerScriptSettings {
      const nextSettings: WorkerScriptSettings = {}
      if (!settings) return nextSettings

      if (typeof settings.logpush === "boolean") nextSettings.logpush = settings.logpush
      if (settings.observability && typeof settings.observability === "object") {
        nextSettings.observability = settings.observability as Record<string, unknown>
      }
      if (Array.isArray(settings.tags)) nextSettings.tags = [...settings.tags]
      if (Array.isArray(settings.tail_consumers)) nextSettings.tail_consumers = [...settings.tail_consumers]

      return nextSettings
    }

    private async getWorkerSettings(scriptName: string): Promise<Record<string, unknown> | null> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/settings`,
        { method: "GET", headers: this.getHeaders() }
      )

      const text = await response.text()
      let payload: { success?: boolean; result?: Record<string, unknown> }
      try {
        payload = JSON.parse(text) as { success?: boolean; result?: Record<string, unknown> }
      } catch {
        return null
      }

      if (!payload.success || !payload.result) {
        return null
      }

      return payload.result
    }
    private async getWorkerScriptSettings(scriptName: string): Promise<WorkerScriptSettings> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/script-settings`,
        { method: "GET", headers: this.getHeaders() }
      )

      const text = await response.text()
      let payload: { success?: boolean; result?: Record<string, unknown> }
      try {
        payload = JSON.parse(text) as { success?: boolean; result?: Record<string, unknown> }
      } catch {
        return {}
      }

      if (!payload.success || !payload.result) {
        return {}
      }

      return this.sanitizeWorkerScriptSettings(payload.result)
    }

    private async updateWorkerScriptSettings(scriptName: string, settings: WorkerScriptSettings): Promise<void> {
      if (Object.keys(settings).length === 0) return

      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/script-settings`,
        {
          method: "PATCH",
          headers: this.getHeaders(),
          body: JSON.stringify(settings),
        }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "同步 Worker 脚本设置失败")
      }
    }

    async getWorkerDeployments(scriptName: string) {
      const response = await this.jsonFetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${encodeURIComponent(scriptName)}/deployments`,
        { method: "GET", headers: this.getHeaders() }
      );
      if (!response.success) throw new Error(this.formatCloudflareErrors(response, "获取 Worker 部署失败"));
      const list = Array.isArray(response.result) ? response.result : response.result?.deployments;
      if (!Array.isArray(list)) throw new Error("部署接口返回未知格式");
      return list.map((d: any) => ({
        id: String(d.id ?? ""), createdOn: String(d.created_on ?? ""),
        source: String(d.source ?? ""), strategy: String(d.strategy ?? ""),
        versions: (Array.isArray(d.versions) ? d.versions : []).map((v: any) => ({
          id: String(v.version_id ?? ""), percentage: typeof v.percentage === "number" ? v.percentage : null,
        })),
      })).sort((a, b) => (Date.parse(b.createdOn) || 0) - (Date.parse(a.createdOn) || 0));
    }

    async getWorkerSchedules(scriptName: string): Promise<WorkerSchedule[]> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${encodeURIComponent(scriptName)}/schedules`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(this.formatCloudflareErrors(response, "读取 Cron Triggers 失败"))
      }

      const schedules = Array.isArray(response.result) ? response.result : response.result?.schedules
      if (!Array.isArray(schedules) || schedules.some((item: any) => typeof item?.cron !== "string" || !item.cron.trim())) {
        throw new Error("Cron 接口返回未知格式，已阻止修改")
      }
      return schedules
    }

    async updateWorkerSchedules(scriptName: string, schedules: WorkerSchedule[]): Promise<void> {
      const payload = schedules
        .map((item: WorkerSchedule) => ({ cron: item.cron }))
        .filter((item: { cron?: string }) => typeof item.cron === "string" && item.cron)

      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${encodeURIComponent(scriptName)}/schedules`,
        {
          method: "PUT",
          headers: this.getHeaders(),
          body: JSON.stringify(payload),
        }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "同步 Cron Triggers 失败")
      }
    }

    private async listWorkerSecrets(scriptName: string): Promise<Array<{ name?: string; type?: string }>> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/secrets`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success || !Array.isArray(response.result)) {
        return []
      }

      return response.result
    }

    async updateWorkerDomainRoute(script: string, route: Pick<WorkerRoute, "id" | "zone_id">, pattern: string) {
      const response = await this.jsonFetch(
        `${this.base_url}/client/v4/zones/${route.zone_id}/workers/routes/${route.id}`,
        { method: "PUT", headers: this.getHeaders(), body: JSON.stringify({ script, pattern }) }
      );
      if (!response.success) throw new Error(this.formatCloudflareErrors(response, "保存 Worker 路由失败"));
    }

    async getWorkerDomainRoutes(scriptName: string, zones: ZoneInfo[]) {
      const routes: WorkerRoute[] = [];
      let next = 0, failed = 0;
      await Promise.all(Array.from({ length: Math.min(5, zones.length) }, async () => {
        while (next < zones.length) {
          const zone = zones[next++];
          try {
            const response = await this.jsonFetch(
              `${this.base_url}/client/v4/zones/${zone.id}/workers/routes`,
              { method: "GET", headers: this.getHeaders() }
            );
            if (!response.success || !Array.isArray(response.result)) { failed++; continue; }
            for (const route of response.result) {
              if (route.script === scriptName && route.id && route.pattern) {
                routes.push({ id: route.id, pattern: route.pattern, script: route.script, zone_id: zone.id });
              }
            }
          } catch { failed++; }
        }
      }));
      return { routes: routes.sort((a, b) => a.pattern.localeCompare(b.pattern)), failed };
    }

    private async listWorkerRoutes(scriptName: string): Promise<WorkerRoute[]> {
      const zones = await this.getZones()
      const routes: WorkerRoute[] = []

      for (const zone of zones) {
        try {
          const response = await fetch(
            `${this.base_url}/client/v4/zones/${zone.id}/workers/routes`,
            { method: "GET", headers: this.getHeaders() }
          ).then((r: any) => r.json())

          if (!response.success || !Array.isArray(response.result)) {
            continue
          }

          for (const route of response.result) {
            if (route?.script === scriptName && route?.id && route?.pattern) {
              routes.push({
                id: route.id,
                pattern: route.pattern,
                script: route.script,
                zone_id: zone.id,
              })
            }
          }
        } catch {}
      }

      return routes
    }

    private async migrateWorkerRoutes(routes: WorkerRoute[], nextName: string): Promise<void> {
      for (const route of routes) {
        const response = await fetch(
          `${this.base_url}/client/v4/zones/${route.zone_id}/workers/routes/${route.id}`,
          {
            method: "PUT",
            headers: this.getHeaders(),
            body: JSON.stringify({
              pattern: route.pattern,
              script: nextName,
            }),
          }
        ).then((r: any) => r.json())

        if (!response.success) {
          throw new Error(response.errors?.[0]?.message || `迁移 Route ${route.pattern} 失败`)
        }
      }
    }

    private async listWorkerDomains(scriptName: string): Promise<WorkerDomain[]> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/domains?service=${encodeURIComponent(scriptName)}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success || !Array.isArray(response.result)) {
        return []
      }

      return response.result
    }

    private async migrateWorkerDomains(domains: WorkerDomain[], nextName: string): Promise<void> {
      for (const domain of domains) {
        if (!domain.hostname || !domain.zone_id) continue

        const response = await fetch(
          `${this.base_url}/client/v4/accounts/${this.accountId}/workers/domains`,
          {
            method: "PUT",
            headers: this.getHeaders(),
            body: JSON.stringify({
              hostname: domain.hostname,
              service: nextName,
              zone_id: domain.zone_id,
              environment: domain.environment,
            }),
          }
        ).then((r: any) => r.json())

        if (!response.success) {
          throw new Error(response.errors?.[0]?.message || `迁移自定义域名 ${domain.hostname} 失败`)
        }
      }
    }
  private extractWorkerCodeFromResponse(contentType: string, rawText: string): string {
    const inferredBoundary = rawText.match(/^(--[^\r\n]+)/)?.[1]?.replace(/^--/, "");
    const boundaryMatch = contentType.match(/boundary=("?)([^";]+)\1/i);
    const boundary = boundaryMatch?.[2] || inferredBoundary;
    if (!boundary) {
      return rawText;
    }

    const normalized = rawText.replace(/\r\n/g, "\n");
    const parts = normalized.split(`--${boundary}`);

    for (const part of parts) {
      const trimmedPart = part.trim();
      if (!trimmedPart || trimmedPart === "--") continue;

      const [rawHeaders, ...bodyParts] = trimmedPart.split("\n\n");
      if (!rawHeaders || bodyParts.length === 0) continue;

      const headers = rawHeaders.toLowerCase();
      const body = bodyParts.join("\n\n").replace(/\n--$/, "").trimEnd();
      const isJavaScriptPart =
        headers.includes("application/javascript") ||
        headers.includes("text/javascript") ||
        headers.includes('name="index.js"') ||
        headers.includes('name="worker.js"') ||
        headers.includes('name="unified-entry.js"') ||
        headers.includes('filename="index.js"') ||
        headers.includes('filename="worker.js"') ||
        headers.includes('filename="unified-entry.js"');

      if (isJavaScriptPart) {
        return body;
      }
    }

    return rawText;
  }

  // ---- Multi-account ----

  loadAccounts() {
    try {
      const raw = Keychain.get(this.ACCOUNTS_KEY);
      if (raw) {
        this.accounts = JSON.parse(raw) as AccountInfo[];
        this.activeAccountId = Keychain.get(this.ACTIVE_KEY) || "";
        const active = this.accounts.find((a: AccountInfo) => a.id === this.activeAccountId);
        if (active) {
          this.accountId = active.accountId;
          this.email = active.email;
          this.token = active.token;
          return;
        }
        if (this.accounts.length > 0) {
          this.switchToAccount(this.accounts[0].id);
          return;
        }
      }
    } catch {}

    // Migrate from legacy Storage
    const legacy = Storage.get(this.KEY) as any;
    if (legacy && legacy.token) {
      this.accountId = legacy.accountId || "";
      this.email = legacy.email || "";
      this.token = legacy.token || "";
      const migrated: AccountInfo = {
        id: this.generateId(),
        label: this.email || "默认账号",
        accountId: this.accountId,
        email: this.email,
        token: this.token,
      };
      this.accounts = [migrated];
      this.activeAccountId = migrated.id;
      this.persistAccounts();
      Storage.remove(this.KEY);
      return;
    }

    // Fallback: try old storage assign
    Object.assign(this, Storage.get(this.KEY));
  }

  switchToAccount(id: string) {
    const account = this.accounts.find((a: AccountInfo) => a.id === id);
    if (!account) return;
    this.activeAccountId = id;
    this.accountId = account.accountId;
    this.email = account.email;
    this.token = account.token;
    this.all = 0;
    this.planName = "";
    Keychain.set(this.ACTIVE_KEY, id);
  }

  async saveAccount(label: string): Promise<{ success: boolean; error?: string; requiresAccountSelection?: boolean; accounts?: CloudflareAccountOption[] }> {
      return this.saveNewAccount(label, this.email, this.token)
    }

    async saveNewAccount(
      label: string,
      email: string,
      token: string,
      selectedAccountId: string = ""
    ): Promise<{ success: boolean; error?: string; requiresAccountSelection?: boolean; accounts?: CloudflareAccountOption[] }> {
      const normalizedToken = token.trim().replace(/[\r\n]/g, "")
      if (!normalizedToken) return { success: false, error: "请输入 Token" }

      const normalizedEmail = email.trim().replace(/[\r\n]/g, "")
      const result = await this.listCloudflareAccounts(normalizedEmail, normalizedToken)
      if (!result.success) return result

      const selectedAccount = this.resolveSelectedCloudflareAccount(result.accounts, selectedAccountId)
      if (!selectedAccount) {
        return {
          success: false,
          error: "检测到多个 Cloudflare 账户，请先选择 Pages 项目所在的账户后再保存",
          requiresAccountSelection: true,
          accounts: result.accounts,
        }
      }

      this.accountId = selectedAccount.id
      this.email = normalizedEmail
      this.token = normalizedToken

      const existing = this.accounts.find(
        (a: AccountInfo) => a.email === this.email && a.token === this.token
      )
      if (existing) {
        existing.label = label || existing.label
        existing.accountId = this.accountId
        existing.accountName = selectedAccount.name
        existing.email = this.email
        existing.token = this.token
        this.activeAccountId = existing.id
      } else {
        const newAccount: AccountInfo = {
          id: this.generateId(),
          label: label || this.email || "账号",
          accountId: this.accountId,
          accountName: selectedAccount.name,
          email: this.email,
          token: this.token,
        }
        this.accounts.push(newAccount)
        this.activeAccountId = newAccount.id
      }

      this.persistAccounts()
      return { success: true }
    }

    async updateAccount(
      id: string,
      label: string,
      email: string,
      token: string,
      selectedAccountId: string = ""
    ): Promise<{ success: boolean; error?: string; requiresAccountSelection?: boolean; accounts?: CloudflareAccountOption[] }> {
      const normalizedToken = token.trim().replace(/[\r\n]/g, "")
      if (!normalizedToken) return { success: false, error: "请输入 Token" }

      const normalizedEmail = email.trim().replace(/[\r\n]/g, "")
      const result = await this.listCloudflareAccounts(normalizedEmail, normalizedToken)
      if (!result.success) return result

      const selectedAccount = this.resolveSelectedCloudflareAccount(result.accounts, selectedAccountId)
      if (!selectedAccount) {
        return {
          success: false,
          error: "检测到多个 Cloudflare 账户，请先选择 Pages 项目所在的账户后再保存",
          requiresAccountSelection: true,
          accounts: result.accounts,
        }
      }

      const account = this.accounts.find((item: AccountInfo) => item.id === id)
      if (!account) {
        return { success: false, error: "账号不存在" }
      }

      account.label = label || normalizedEmail || "账号"
      account.email = normalizedEmail
      account.token = normalizedToken
      account.accountId = selectedAccount.id
      account.accountName = selectedAccount.name

      if (this.activeAccountId === id) {
        this.accountId = selectedAccount.id
        this.email = normalizedEmail
        this.token = normalizedToken
        this.all = 0
        this.planName = ""
      }

      this.persistAccounts()
      return { success: true }
    }
  removeAccount(id: string) {
    this.accounts = this.accounts.filter((a: AccountInfo) => a.id !== id);
    if (this.activeAccountId === id) {
      if (this.accounts.length > 0) {
        this.switchToAccount(this.accounts[0].id);
      } else {
        this.activeAccountId = "";
        this.accountId = "";
        this.email = "";
        this.token = "";
      }
    }
    this.persistAccounts();
  }

  getAccountsList(): AccountInfo[] {
    return this.accounts;
  }

  getActiveAccountId(): string {
    return this.activeAccountId;
  }

  getActiveAccountLabel(): string {
    const active = this.accounts.find((a: AccountInfo) => a.id === this.activeAccountId);
    return active?.label || "";
  }

  getWorkersListWarnings(): string[] {
    return [...this.workersListWarnings]
  }

  private persistAccounts() {
    Keychain.set(this.ACCOUNTS_KEY, JSON.stringify(this.accounts));
    Keychain.set(this.ACTIVE_KEY, this.activeAccountId);
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  private normalizeCloudflareAccounts(source: unknown): CloudflareAccountOption[] {
    if (!Array.isArray(source)) return []

    const deduped = new Map<string, CloudflareAccountOption>()

    source.forEach((item: unknown) => {
      if (!item || typeof item !== "object") return
      const record = item as Record<string, unknown>
      const id = typeof record.id === "string" ? record.id.trim() : ""
      if (!id) return

      const name = typeof record.name === "string" && record.name.trim()
        ? record.name.trim()
        : id

      deduped.set(id, { id, name })
    })

    return Array.from(deduped.values())
  }

  private resolveSelectedCloudflareAccount(
    accounts: CloudflareAccountOption[],
    selectedAccountId: string
  ): CloudflareAccountOption | undefined {
    const preferredId = selectedAccountId.trim()
    if (preferredId) {
      return accounts.find((item: CloudflareAccountOption) => item.id === preferredId)
    }

    if (accounts.length === 1) {
      return accounts[0]
    }

    const readableAccounts = accounts.filter((item: CloudflareAccountOption) => item.pagesReadable)
    if (readableAccounts.length === 1) {
      return readableAccounts[0]
    }

    return undefined
  }

  private async probePagesAccessForAccount(
    account: CloudflareAccountOption,
    email: string,
    token: string
  ): Promise<CloudflareAccountOption> {
    try {
      const payload = await this.fetchPagesProjectsPage(account.id, {
        email,
        token,
        page: 1,
        perPage: 1,
      })

      if (!payload.success) {
        return {
          ...account,
          pagesReadable: false,
          pagesError: payload.errors?.[0]?.message || "读取 Pages 列表失败",
        }
      }

      const resultInfo = payload.result_info || payload.resultInfo || {}
      const totalCount = Number(resultInfo.total_count || resultInfo.count || 0)

      return {
        ...account,
        pagesReadable: true,
        pagesProjectCount: Number.isFinite(totalCount) ? totalCount : undefined,
      }
    } catch (error: any) {
      return {
        ...account,
        pagesReadable: false,
        pagesError: error?.message || String(error),
      }
    }
  }

  private async fetchPagesProjectsPage(
    accountId: string,
    options?: {
      email?: string;
      token?: string;
      page?: number;
      perPage?: number;
    }
  ): Promise<any> {
    const queryParams: string[] = []
    if (typeof options?.page === "number") {
      queryParams.push(`page=${options.page}`)
    }
    if (typeof options?.perPage === "number") {
      queryParams.push(`per_page=${options.perPage}`)
    }

    const query = queryParams.length > 0 ? `?${queryParams.join("&")}` : ""
    const headers = options?.token !== undefined
      ? {
          "Content-Type": "application/json",
          ...this.buildAuthHeaders(options.email || "", options.token),
        }
      : this.getHeaders()

    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${accountId}/pages/projects${query}`,
      {
        method: "GET",
        headers,
      }
    )

    const text = await response.text()
    try {
      return JSON.parse(text)
    } catch {
      throw new Error(`读取 Pages 列表失败（accountId: ${accountId}，HTTP ${response.status}）：API 返回非 JSON 响应`)
    }
  }

  // ---- Legacy save() compatibility ----

  async save(): Promise<{ success: boolean; error?: string }> {
    return this.saveAccount(this.email || "默认账号");
  }

  // ---- Auth ----

  private getAuthHeaders(): Record<string, string> {
      const token = this.token.trim()
      if (!this.email.trim()) {
        return { "Authorization": `Bearer ${token}` }
      }
      return { "X-Auth-Email": this.email.trim(), "X-Auth-Key": token }
    }

    private getHeaders(): Record<string, string> {
      return { "Content-Type": "application/json", ...this.getAuthHeaders() }
    }

    private buildAuthHeaders(email: string, token: string): Record<string, string> {
      if (!email.trim()) {
        return { "Authorization": `Bearer ${token.trim()}` }
      }
      return {
        "X-Auth-Email": email.trim(),
        "X-Auth-Key": token.trim(),
      }
    }

    async listCloudflareAccounts(email: string, token: string): Promise<{ success: boolean; accounts: CloudflareAccountOption[]; error?: string }> {
      try {
        const accounts: CloudflareAccountOption[] = []
        const perPage = 50
        let page = 1
        let totalPages = 1

        while (page <= totalPages) {
          const r = await fetch(`${this.base_url}/client/v4/accounts?per_page=${perPage}&page=${page}`, {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              ...this.buildAuthHeaders(email, token),
            },
          })

          const text = await r.text()
          let response: any
          try {
            response = JSON.parse(text)
          } catch {
            return { success: false, accounts: [], error: `认证失败 (HTTP ${r.status})，请检查令牌是否正确` }
          }

          if (!response.success) {
            const error = response.errors?.[0]?.message || JSON.stringify(response.errors)
            return { success: false, accounts: [], error }
          }

          const pageAccounts = this.normalizeCloudflareAccounts(response.result)
          accounts.push(...pageAccounts)

          const resultInfo = response.result_info || response.resultInfo || {}
          const nextTotalPages = Number(resultInfo.total_pages || resultInfo.totalPages || 0)
          if (nextTotalPages > 0) {
            totalPages = nextTotalPages
          } else if (pageAccounts.length < perPage) {
            break
          } else {
            totalPages = page + 1
          }

          page += 1
        }

        const normalizedAccounts = this.normalizeCloudflareAccounts(accounts)
        if (normalizedAccounts.length === 0) {
          return { success: false, accounts: [], error: "未找到任何可访问的 Cloudflare 账户" }
        }

        const probedAccounts = await Promise.all(
          normalizedAccounts.map((account: CloudflareAccountOption) =>
            this.probePagesAccessForAccount(account, email, token)
          )
        )

        return { success: true, accounts: probedAccounts }
      } catch (e: any) {
        return { success: false, accounts: [], error: e.message || String(e) }
      }
    }
  // ---- Usage / Workers ----

  async getUsage() {
    const now = new Date();
    const endDate = now.toISOString();
    now.setUTCHours(0, 0, 0, 0);
    const startDate = now.toISOString();

    const graphqlPromise = this.jsonFetch(`${this.base_url}/client/v4/graphql`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        query: `query getBillingMetrics($accountId: String!, $filter: AccountWorkersInvocationsAdaptiveFilter_InputObject) {
          viewer {
            accounts(filter: {accountTag: $accountId}) {
              pagesFunctionsInvocationsAdaptiveGroups(limit: 1000, filter: $filter) {
                sum { requests }
              }
              workersInvocationsAdaptive(limit: 10000, filter: $filter) {
                sum { requests }
              }
            }
          }
        }`,
        variables: {
          accountId: this.accountId,
          filter: { datetime_geq: startDate, datetime_leq: endDate },
        },
      }),
    });

    // 并行请求：订阅信息（如需）和用量数据同时获取
    const needLimit = this.all === 0;
    const [graphqlResult] = await Promise.all([
      graphqlPromise,
      needLimit ? this.fetchWorkerLimit() : undefined,
    ]);

    const { pagesFunctionsInvocationsAdaptiveGroups, workersInvocationsAdaptive } =
      graphqlResult?.data?.viewer?.accounts?.[0] || {};

    const pages = pagesFunctionsInvocationsAdaptiveGroups?.reduce(
      (a: number, b: { sum: { requests: number } }) => a + b?.sum?.requests,
      0
    ) || 0;
    const workers = workersInvocationsAdaptive?.reduce(
      (a: number, b: { sum: { requests: number } }) => a + b?.sum?.requests,
      0
    ) || 0;

    return { all: this.all, pages, workers, planName: this.planName };
  }

  private async fetchWorkerLimit() {
    try {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/subscriptions`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json());

      if (response.success && response.result?.length > 0) {
        const workersSub = response.result.find(
          (s: any) => s.rate_plan?.id?.toLowerCase().includes("workers")
        );
        if (workersSub) {
          const planId = (workersSub.rate_plan?.id || "").toLowerCase();
          const planName = workersSub.rate_plan?.public_name || "";
          if (planId.includes("free")) {
            this.planName = planName || "Workers Free";
            this.all = 100_000;
          } else {
            this.planName = planName || "Workers Paid";
            this.all = 10_000_000;
          }
        } else {
          this.planName = "Workers Free";
          this.all = 100_000;
        }
      } else {
        this.planName = "Workers Free";
        this.all = 100_000;
      }
    } catch {
      this.planName = "Workers Free";
      this.all = 100_000;
    }
  }

  async getWorkerStatus() {
    const now = new Date();
    const endDate = now.toISOString();
    now.setUTCHours(0, 0, 0, 0);
    const startDate = now.toISOString();

    const result = await this.jsonFetch(`${this.base_url}/client/v4/graphql`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        query: `query getWorkerMetrics($accountId: String!, $filter: AccountWorkersInvocationsAdaptiveFilter_InputObject) {
          viewer {
            accounts(filter: {accountTag: $accountId}) {
              workersInvocationsAdaptive(limit: 10000, filter: $filter) {
                sum { requests subrequests errors }
                quantiles { cpuTimeP50 }
              }
            }
          }
        }`,
        variables: {
          accountId: this.accountId,
          filter: { datetime_geq: startDate, datetime_leq: endDate },
        },
      }),
    });

    if (result?.errors && result.errors.length > 0) {
      throw new Error(result.errors[0].message || "获取 Worker 状态失败");
    }

    const data = result?.data;

    const workersArray = data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive || [];

    const requests = workersArray.reduce(
      (a: number, b: any) => a + (b?.sum?.requests || 0), 0
    );
    const subrequests = workersArray.reduce(
      (a: number, b: any) => a + (b?.sum?.subrequests || 0), 0
    );
    const errors = workersArray.reduce(
      (a: number, b: any) => a + (b?.sum?.errors || 0), 0
    );
    const cpuTimes = workersArray
      .map((item: any) => item?.quantiles?.cpuTimeP50)
      .filter((time: any) => time != null);
    const cpuTime = cpuTimes.length > 0
      ? cpuTimes.reduce((a: number, b: number) => a + b, 0) / cpuTimes.length
      : 0;

    return { requests, subrequests, errors, cpuTime };
  }

  // ---- Workers ----

  async listKvNamespaceOptions(): Promise<BindingOption[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces?per_page=100`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 KV Namespace 列表失败")
    }

    return (response.result || []).map((item: any) => ({
      label: item.title || item.id || "未命名 Namespace",
      value: item.id || "",
      subtitle: item.id || "",
    }))
  }

  async listKvNamespaces(): Promise<KvNamespaceInfo[]> {
    const namespaces: KvNamespaceInfo[] = []
    let page = 1
    let totalPages = 1
    const perPage = 100

    while (page <= totalPages) {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces?per_page=${perPage}&page=${page}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "获取 KV Namespace 列表失败")
      }

      const result = Array.isArray(response.result) ? response.result : []
      namespaces.push(
        ...result.map((item: any) => ({
          id: item.id || "",
          title: item.title || item.id || "未命名 Namespace",
          supports_url_encoding: item.supports_url_encoding,
        }))
      )

      const resultInfo = response.result_info || response.resultInfo || {}
      const nextTotalPages = Number(resultInfo.total_pages || resultInfo.totalPages || 0)
      if (nextTotalPages > 0) {
        totalPages = nextTotalPages
      } else if (result.length < perPage) {
        break
      } else {
        totalPages = page + 1
      }

      page += 1
    }

    return namespaces.sort((a: KvNamespaceInfo, b: KvNamespaceInfo) =>
      a.title.localeCompare(b.title, "zh-CN")
    )
  }

  async createKvNamespace(title: string): Promise<KvNamespaceInfo> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({ title }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "创建 KV Namespace 失败")
    }

    return {
      id: response.result?.id || "",
      title: response.result?.title || title,
      supports_url_encoding: response.result?.supports_url_encoding,
    }
  }

  async updateKvNamespace(namespaceId: string, title: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces/${namespaceId}`,
      {
        method: "PUT",
        headers: this.getHeaders(),
        body: JSON.stringify({ title }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新 KV Namespace 失败")
    }
  }

  async deleteKvNamespace(namespaceId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces/${namespaceId}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除 KV Namespace 失败")
    }
  }

  async listKvKeys(namespaceId: string, prefix: string = ""): Promise<KvKeyInfo[]> {
    const keys: KvKeyInfo[] = []
    let cursor = ""

    while (true) {
      const queryParts = ["limit=1000"]
      if (cursor) queryParts.push(`cursor=${encodeURIComponent(cursor)}`)
      if (prefix.trim()) queryParts.push(`prefix=${encodeURIComponent(prefix.trim())}`)
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces/${namespaceId}/keys?${queryParts.join("&")}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "获取 KV 键列表失败")
      }

      const result = Array.isArray(response.result) ? response.result : []
      keys.push(
        ...result.map((item: any) => ({
          name: item.name || "",
          expiration: item.expiration,
          metadata: item.metadata,
        }))
      )

      const nextCursor = response.result_info?.cursor || response.result_info?.continuation_token || ""
      if (!nextCursor) break
      cursor = nextCursor
    }

    return keys.sort((a: KvKeyInfo, b: KvKeyInfo) => a.name.localeCompare(b.name, "zh-CN"))
  }

  async getKvValue(namespaceId: string, key: string): Promise<string> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}`,
      {
        method: "GET",
        headers: this.getAuthHeaders(),
      }
    )

    const text = await response.text()
    if (response.status >= 400) {
      try {
        const payload = JSON.parse(text)
        throw new Error(payload.errors?.[0]?.message || "获取 KV 值失败")
      } catch (error) {
        if (error instanceof Error) throw error
        throw new Error(`获取 KV 值失败 (HTTP ${response.status})`)
      }
    }

    return text
  }

  async putKvValue(namespaceId: string, key: string, value: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}`,
      {
        method: "PUT",
        headers: {
          ...this.getAuthHeaders(),
          "Content-Type": "text/plain; charset=utf-8",
        },
        body: value,
      }
    )

    const text = await response.text()
    if (!text) {
      if (response.status >= 400) {
        throw new Error(`保存 KV 值失败 (HTTP ${response.status})`)
      }
      return
    }

    try {
      const payload = JSON.parse(text)
      if (!payload.success) {
        throw new Error(payload.errors?.[0]?.message || "保存 KV 值失败")
      }
    } catch (error) {
      if (response.status >= 400) {
        throw error instanceof Error ? error : new Error(`保存 KV 值失败 (HTTP ${response.status})`)
      }
    }
  }

  async deleteKvValue(namespaceId: string, key: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}`,
      { method: "DELETE", headers: this.getAuthHeaders() }
    )

    const text = await response.text()
    if (!text) {
      if (response.status >= 400) {
        throw new Error(`删除 KV 键失败 (HTTP ${response.status})`)
      }
      return
    }

    try {
      const payload = JSON.parse(text)
      if (!payload.success) {
        throw new Error(payload.errors?.[0]?.message || "删除 KV 键失败")
      }
    } catch (error) {
      if (response.status >= 400) {
        throw error instanceof Error ? error : new Error(`删除 KV 键失败 (HTTP ${response.status})`)
      }
    }
  }

  async listD1DatabaseOptions(): Promise<BindingOption[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database?per_page=100`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 D1 数据库列表失败")
    }

    return (response.result || []).map((item: any) => ({
      label: item.name || item.uuid || "未命名 D1",
      value: item.uuid || item.id || "",
      subtitle: item.uuid || item.id || "",
    }))
  }

  async listD1Databases(): Promise<D1DatabaseInfo[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database?per_page=100`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 D1 数据库列表失败")
    }

    return (response.result || [])
      .map((item: any) => ({
        uuid: item.uuid || item.id || "",
        name: item.name || item.uuid || "未命名 D1",
        created_at: item.created_at || item.created_on,
        file_size: item.file_size,
        version: item.version,
        num_tables: item.num_tables,
      }))
      .sort((a: D1DatabaseInfo, b: D1DatabaseInfo) => a.name.localeCompare(b.name, "zh-CN"))
  }

  async createD1Database(name: string, primaryLocationHint: string = ""): Promise<D1DatabaseInfo> {
    const body: Record<string, unknown> = { name }
    if (primaryLocationHint.trim()) {
      body.primary_location_hint = primaryLocationHint.trim()
    }

    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "创建 D1 数据库失败")
    }

    return {
      uuid: response.result?.uuid || response.result?.id || "",
      name: response.result?.name || name,
      created_at: response.result?.created_at || response.result?.created_on,
      file_size: response.result?.file_size,
      version: response.result?.version,
      num_tables: response.result?.num_tables,
    }
  }

  async getD1Database(databaseId: string): Promise<D1DatabaseInfo> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database/${databaseId}`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 D1 数据库详情失败")
    }

    return {
      uuid: response.result?.uuid || response.result?.id || databaseId,
      name: response.result?.name || databaseId,
      created_at: response.result?.created_at || response.result?.created_on,
      file_size: response.result?.file_size,
      version: response.result?.version,
      num_tables: response.result?.num_tables,
    }
  }

  async updateD1Database(databaseId: string, name: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database/${databaseId}`,
      {
        method: "PATCH",
        headers: this.getHeaders(),
        body: JSON.stringify({ name }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新 D1 数据库失败")
    }
  }

  async deleteD1Database(databaseId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database/${databaseId}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除 D1 数据库失败")
    }
  }

  async queryD1Database(databaseId: string, sql: string, params: unknown[] = []): Promise<D1QueryResult[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/d1/database/${databaseId}/query`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({ sql, params }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "执行 D1 SQL 失败")
    }

    const result = response.result
    if (Array.isArray(result)) {
      return result as D1QueryResult[]
    }
    if (result && typeof result === "object") {
      return [result as D1QueryResult]
    }
    return []
  }

  async listR2BucketOptions(): Promise<BindingOption[]> {
    const buckets: BindingOption[] = []
    let cursor = ""

    while (true) {
      const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/r2/buckets${query}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "获取 R2 Bucket 列表失败")
      }

      const result = response.result?.buckets || response.result || []
      buckets.push(
        ...result.map((item: any) => ({
          label: item.name || "未命名 Bucket",
          value: item.name || "",
          subtitle: item.creation_date || item.created_on || "",
        }))
      )

      const nextCursor = response.result_info?.cursor || response.result_info?.continuation_token || ""
      if (!nextCursor) break
      cursor = nextCursor
    }

    return buckets
  }

  async listR2Buckets(): Promise<R2BucketInfo[]> {
    const buckets: R2BucketInfo[] = []
    let cursor = ""

    while (true) {
      const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/r2/buckets${query}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "获取 R2 Bucket 列表失败")
      }

      const result = response.result?.buckets || response.result || []
      buckets.push(
        ...result.map((item: any) => ({
          name: item.name || "",
          creation_date: item.creation_date || item.created_on,
          location: item.location,
          storage_class: item.storage_class,
          jurisdiction: item.jurisdiction,
        }))
      )

      const nextCursor = response.result_info?.cursor || response.result_info?.continuation_token || ""
      if (!nextCursor) break
      cursor = nextCursor
    }

    return buckets.sort((a: R2BucketInfo, b: R2BucketInfo) => a.name.localeCompare(b.name, "zh-CN"))
  }

  async createR2Bucket(name: string, location: string = ""): Promise<void> {
    const body: Record<string, unknown> = { name }
    if (location.trim()) {
      body.location = location.trim()
    }

    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/r2/buckets`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "创建 R2 Bucket 失败")
    }
  }

  async getR2Bucket(bucketName: string): Promise<R2BucketInfo> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/r2/buckets/${encodeURIComponent(bucketName)}`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 R2 Bucket 详情失败")
    }

    const result = response.result || {}
    return {
      name: result.name || bucketName,
      creation_date: result.creation_date || result.created_on,
      location: result.location,
      storage_class: result.storage_class,
      jurisdiction: result.jurisdiction,
    }
  }

  async deleteR2Bucket(bucketName: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/r2/buckets/${encodeURIComponent(bucketName)}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除 R2 Bucket 失败")
    }
  }

  async listWorkerServiceOptions(): Promise<BindingOption[]> {
    const scripts = await this.getWorkerScriptsList()
    return scripts.map((item: WorkerInfo) => ({
      label: item.id,
      value: item.id,
      subtitle: item.modified_on || item.created_on || "",
    }))
  }

  async listTunnels(): Promise<TunnelInfo[]> {
    const tunnels: TunnelInfo[] = []
    let page = 1
    let totalPages = 1
    const perPage = 100

    while (page <= totalPages) {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/cfd_tunnel?is_deleted=false&page=${page}&per_page=${perPage}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "获取 Tunnel 列表失败")
      }

      const result = Array.isArray(response.result) ? response.result : []
      tunnels.push(...result.map((item: any) => this.normalizeTunnel(item)))

      const resultInfo = response.result_info || response.resultInfo || {}
      const nextTotalPages = Number(resultInfo.total_pages || resultInfo.totalPages || 0)
      if (nextTotalPages > 0) {
        totalPages = nextTotalPages
      } else if (result.length < perPage) {
        break
      } else {
        totalPages = page + 1
      }

      page += 1
    }

    return tunnels.sort((a: TunnelInfo, b: TunnelInfo) => a.name.localeCompare(b.name, "zh-CN"))
  }

  async getTunnel(tunnelId: string): Promise<TunnelInfo> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/cfd_tunnel/${tunnelId}`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 Tunnel 详情失败")
    }

    return this.normalizeTunnel(response.result || {})
  }

  async updateTunnel(tunnelId: string, payload: { name?: string }): Promise<TunnelInfo> {
    const body: Record<string, unknown> = {}
    if (typeof payload.name === "string" && payload.name.trim()) {
      body.name = payload.name.trim()
    }

    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/cfd_tunnel/${tunnelId}`,
      {
        method: "PATCH",
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新 Tunnel 失败")
    }

    return this.normalizeTunnel(response.result || {})
  }

  async deleteTunnel(tunnelId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/cfd_tunnel/${tunnelId}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除 Tunnel 失败")
    }
  }

  async getTunnelConfiguration(tunnelId: string): Promise<TunnelConfigurationInfo> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/cfd_tunnel/${tunnelId}/configurations`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 Tunnel 配置失败")
    }

    const result = response.result || {}
    return {
      config: result.config && typeof result.config === "object" ? result.config as Record<string, unknown> : {},
      source: result.source,
      version: result.version,
    }
  }

  async updateTunnelConfiguration(tunnelId: string, config: Record<string, unknown>): Promise<TunnelConfigurationInfo> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/cfd_tunnel/${tunnelId}/configurations`,
      {
        method: "PUT",
        headers: this.getHeaders(),
        body: JSON.stringify({ config }),
      }
    ).then((r: any) => r.json())

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新 Tunnel 配置失败")
    }

    const result = response.result || {}
    return {
      config: result.config && typeof result.config === "object" ? result.config as Record<string, unknown> : config,
      source: result.source,
      version: result.version,
    }
  }

  private normalizeTunnel(source: any): TunnelInfo {
    return {
      id: source?.id || "",
      name: source?.name || source?.id || "未命名 Tunnel",
      status: source?.status,
      created_at: source?.created_at || source?.createdAt,
      deleted_at: source?.deleted_at || source?.deletedAt,
      remote_config: source?.remote_config,
      config_src: source?.config_src,
      connections: Array.isArray(source?.connections)
        ? source.connections.map((item: any) => ({
            colo_name: item?.colo_name,
            id: item?.id,
            is_pending_reconnect: item?.is_pending_reconnect,
            opened_at: item?.opened_at,
            origin_ip: item?.origin_ip,
            client_id: item?.client_id,
            version: item?.version,
          }))
        : [],
    }
  }

  async getWorkersList() {
    this.workersListWarnings = []

    const [workerScriptsResult, pagesProjectsResult] = await Promise.allSettled([
      this.getWorkerScriptsList(),
      this.getPagesProjectsList(),
    ])

    if (workerScriptsResult.status === "rejected" && pagesProjectsResult.status === "rejected") {
      throw new Error(
        [
          `获取 Workers 失败：${workerScriptsResult.reason instanceof Error ? workerScriptsResult.reason.message : String(workerScriptsResult.reason)}`,
          `获取 Pages 失败：${pagesProjectsResult.reason instanceof Error ? pagesProjectsResult.reason.message : String(pagesProjectsResult.reason)}`,
        ].join("\n")
      )
    }

    if (workerScriptsResult.status === "rejected") {
      this.workersListWarnings.push(
        `Workers 列表读取失败：${workerScriptsResult.reason instanceof Error ? workerScriptsResult.reason.message : String(workerScriptsResult.reason)}`
      )
    }

    if (pagesProjectsResult.status === "rejected") {
      this.workersListWarnings.push(
        `Pages 列表读取失败：${pagesProjectsResult.reason instanceof Error ? pagesProjectsResult.reason.message : String(pagesProjectsResult.reason)}`
      )
    }

    const workerScripts = workerScriptsResult.status === "fulfilled" ? workerScriptsResult.value : []
    const pagesProjects = pagesProjectsResult.status === "fulfilled" ? pagesProjectsResult.value : []

    const merged = new Map<string, WorkerInfo>();

    workerScripts.forEach((item: WorkerInfo) => {
      merged.set(`worker:${(item.id || "").toLowerCase()}`, item);
    });

    pagesProjects.forEach((item: WorkerInfo) => {
      merged.set(`pages:${(item.id || "").toLowerCase()}`, item);
    });

    const updatedAt = (item: WorkerInfo) => {
      const modified = Date.parse(item.modified_on || "");
      if (Number.isFinite(modified)) return modified;
      const created = Date.parse(item.created_on || "");
      return Number.isFinite(created) ? created : -Infinity;
    };
    return Array.from(merged.values()).sort((a, b) =>
      (updatedAt(b) - updatedAt(a)) || (a.id || "").localeCompare(b.id || "", "zh-CN")
    );
  }

  private async getWorkerScriptsList(): Promise<WorkerInfo[]> {
    if (!this.accountId) {
      throw new Error("当前账号缺少 Cloudflare Account ID，请在设置中重新保存并选择正确账户")
    }

    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(
        `读取 Workers 列表失败（accountId: ${this.accountId}）：${response.errors?.[0]?.message || "未知错误"}`
      );
    }

    return (response.result || []).map((item: WorkerInfo) => ({
      ...item,
      itemType: "worker",
    }));
  }

  private async getPagesProjectsList(): Promise<WorkerInfo[]> {
    if (!this.accountId) {
      throw new Error("当前账号缺少 Cloudflare Account ID，请在设置中重新保存并选择正确账户")
    }

    const projects: WorkerInfo[] = []
    let firstResponse: any

    try {
      firstResponse = await this.fetchPagesProjectsPage(this.accountId)
    } catch {
      firstResponse = await this.fetchPagesProjectsPage(this.accountId, { page: 1, perPage: 1 })
    }

    if (!firstResponse.success) {
      const fallbackResponse = await this.fetchPagesProjectsPage(this.accountId, { page: 1, perPage: 1 })
      if (!fallbackResponse.success) {
        throw new Error(
          `读取 Pages 列表失败（accountId: ${this.accountId}）：${fallbackResponse.errors?.[0]?.message || firstResponse.errors?.[0]?.message || "未知错误"}`
        )
      }
      firstResponse = fallbackResponse
    }

    const appendProjects = (response: any) => {
      const result = Array.isArray(response.result) ? response.result : []
      projects.push(
        ...result.map((project: any) => ({
          id: project.name,
          created_on: project.created_on || project.createdOn,
          modified_on:
            [project.modified_on, project.modifiedOn, project.latest_deployment?.modified_on,
              project.latest_deployment?.created_on, project.canonical_deployment?.modified_on,
              project.canonical_deployment?.created_on]
              .filter((value) => Number.isFinite(Date.parse(value || "")))
              .sort((a, b) => Date.parse(b) - Date.parse(a))[0],
          itemType: "pages" as const,
        }))
      )
      return result
    }

    const firstResult = appendProjects(firstResponse)
    const resultInfo = firstResponse.result_info || firstResponse.resultInfo || {}
    const totalPages = Number(resultInfo.total_pages || resultInfo.totalPages || 1)
    const perPage = Number(resultInfo.per_page || resultInfo.perPage || firstResult.length || 20)

    if (!Number.isFinite(totalPages) || totalPages <= 1) {
      return projects
    }

    for (let page = 2; page <= totalPages; page += 1) {
      const response = await this.fetchPagesProjectsPage(this.accountId, { page, perPage })
      if (!response.success) {
        throw new Error(
          `读取 Pages 列表失败（accountId: ${this.accountId}，page: ${page}，per_page: ${perPage}）：${response.errors?.[0]?.message || "未知错误"}`
        )
      }
      appendProjects(response)
    }

    return projects
  }

  async getWorkerDetail(scriptName: string): Promise<WorkerInfo> {
      const settingsResponse = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/settings`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      const base: WorkerInfo = { id: scriptName, itemType: "worker" }

      if (settingsResponse.success && settingsResponse.result) {
        return { ...base, ...settingsResponse.result }
      }
      return base
    }

    async getWorkerMetadata(scriptName: string): Promise<WorkerMetadata> {
      const settings = await this.getWorkerSettings(scriptName)
      return this.sanitizeWorkerMetadata(settings) as WorkerMetadata
    }

    async updateWorkerMetadata(scriptName: string, metadata: WorkerMetadata): Promise<void> {
      const newMetadata = this.sanitizeWorkerMetadata(metadata as Record<string, unknown>)

      // 使用 PATCH /settings 端点仅更新绑定与参数，无需重新上传代码
      // 这比 PUT 整个 Worker（代码+元数据）更安全，权限要求更低
      const settingsPayload: Record<string, unknown> = {}

      // 传递 bindings
      if (Array.isArray(newMetadata.bindings)) {
        settingsPayload.bindings = newMetadata.bindings
      }

      // 传递 compatibility_date
      if (newMetadata.compatibility_date) {
        settingsPayload.compatibility_date = newMetadata.compatibility_date
      }

      // 传递 compatibility_flags
      if (Array.isArray(newMetadata.compatibility_flags) && (newMetadata.compatibility_flags as string[]).length > 0) {
        settingsPayload.compatibility_flags = newMetadata.compatibility_flags
      }

      // 传递 usage_model
      if (newMetadata.usage_model) {
        settingsPayload.usage_model = newMetadata.usage_model
      }

      // 传递 logpush
      if (newMetadata.logpush !== undefined) {
        settingsPayload.logpush = newMetadata.logpush
      }

      // 传递 placement
      if (newMetadata.placement) {
        settingsPayload.placement = newMetadata.placement
      }

      // 传递 limits
      if (newMetadata.limits) {
        settingsPayload.limits = newMetadata.limits
      }

      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/settings`,
        {
          method: "PATCH",
          headers: this.getHeaders(),
          body: JSON.stringify(settingsPayload),
        }
      )
      const text = await response.text()
      let payload: any
      try {
        payload = JSON.parse(text)
      } catch {
        throw new Error(`保存绑定配置失败 (HTTP ${response.status}): ${text.substring(0, 200)}`)
      }

      if (!payload.success) {
        const error = payload.errors?.[0]?.message || "保存 Worker 绑定配置失败"
        throw new Error(error)
      }
    }

    async getPagesProjectDetail(projectName: string): Promise<PagesProjectDetail> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}`,
        { method: "GET", headers: this.getHeaders() }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "获取 Pages 项目详情失败")
      }

      const result = response.result || {}
      const detail: PagesProjectDetail = {
        id: result.name || projectName,
        name: result.name || projectName,
        created_on: result.created_on,
        modified_on: result.latest_deployment?.modified_on || result.canonical_deployment?.modified_on,
        uses_functions: result.uses_functions,
        preview_script_name: result.preview_script_name,
        production_script_name: result.production_script_name,
        subdomain: result.subdomain,
        production_branch: result.production_branch,
        deployment_configs: result.deployment_configs,
        itemType: "pages",
      }
      return detail
    }

    async updatePagesProjectDeploymentConfigs(
      projectName: string,
      deploymentConfigs: { preview?: PagesDeploymentConfig; production?: PagesDeploymentConfig }
    ): Promise<PagesProjectDetail> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}`,
        {
          method: "PATCH",
          headers: this.getHeaders(),
          body: JSON.stringify({ deployment_configs: deploymentConfigs }),
        }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "更新 Pages 配置失败")
      }

      const result = response.result || {}
      return {
        id: result.name || projectName,
        name: result.name || projectName,
        created_on: result.created_on,
        modified_on: result.latest_deployment?.modified_on || result.canonical_deployment?.modified_on,
        uses_functions: result.uses_functions,
        preview_script_name: result.preview_script_name,
        production_script_name: result.production_script_name,
        subdomain: result.subdomain,
        production_branch: result.production_branch,
        deployment_configs: result.deployment_configs,
        itemType: "pages",
      }
    }

    async renamePagesProject(projectName: string, nextName: string): Promise<PagesProjectDetail> {
      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}`,
        {
          method: "PATCH",
          headers: this.getHeaders(),
          body: JSON.stringify({ name: nextName }),
        }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "更新 Pages 项目名称失败")
      }

      const result = response.result || {}
      return {
        id: result.name || nextName,
        name: result.name || nextName,
        created_on: result.created_on,
        modified_on: result.latest_deployment?.modified_on || result.canonical_deployment?.modified_on,
        uses_functions: result.uses_functions,
        preview_script_name: result.preview_script_name,
        production_script_name: result.production_script_name,
        subdomain: result.subdomain,
        production_branch: result.production_branch,
        deployment_configs: result.deployment_configs,
        itemType: "pages",
      }
    }

    async createPagesProject(input: PagesProjectCreateInput): Promise<PagesProjectDetail> {
      const payload = {
        name: input.name.trim(),
        production_branch: input.production_branch.trim(),
      }

      const response = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects`,
        {
          method: "POST",
          headers: this.getHeaders(),
          body: JSON.stringify(payload),
        }
      ).then((r: any) => r.json())

      if (!response.success) {
        throw new Error(response.errors?.[0]?.message || "创建 Pages 项目失败")
      }

      const result = response.result || {}
      return {
        id: result.name || payload.name,
        name: result.name || payload.name,
        created_on: result.created_on,
        modified_on: result.latest_deployment?.modified_on || result.canonical_deployment?.modified_on,
        uses_functions: result.uses_functions,
        preview_script_name: result.preview_script_name,
        production_script_name: result.production_script_name,
        subdomain: result.subdomain,
        production_branch: result.production_branch || payload.production_branch,
        deployment_configs: result.deployment_configs,
        itemType: "pages",
      }
    }

    async renameWorker(scriptName: string, nextName: string): Promise<void> {
      const code = await this.getWorkerCode(scriptName)
      const currentSettings = await this.getWorkerSettings(scriptName)
      const scriptSettings = await this.getWorkerScriptSettings(scriptName)
      const schedules = await this.getWorkerSchedules(scriptName)
      const secrets = await this.listWorkerSecrets(scriptName)
      const routes = await this.listWorkerRoutes(scriptName)
      const domains = await this.listWorkerDomains(scriptName)
      if (secrets.length > 0) {
        const names = secrets
          .map((item: { name?: string }) => item.name)
          .filter(Boolean)
          .slice(0, 5)
          .join(", ")
        throw new Error(
          `当前 Worker 包含 Secret 绑定，无法安全自动改名。${names ? `检测到：${names}。` : ""}请在 Cloudflare Dashboard 或 Wrangler 中手动迁移后再删除旧 Worker。`
        )
      }
      const metadata = this.sanitizeWorkerMetadata(currentSettings)
      const { boundary, body } = this.buildWorkerMultipartBody(code, metadata)
      const headers = {
        ...this.getAuthHeaders(),
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
      }

      const createResponse = await fetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${nextName}`,
        { method: "PUT", headers, body }
      )
      const createText = await createResponse.text()
      let createPayload: any
      try {
        createPayload = JSON.parse(createText)
      } catch {
        throw new Error(`创建新 Worker 失败 (HTTP ${createResponse.status}): ${createText.substring(0, 200)}`)
      }

      if (!createPayload.success) {
        const error = createPayload.errors?.[0]?.message || "创建新 Worker 失败"
        throw new Error(error)
      }

      await this.updateWorkerScriptSettings(nextName, scriptSettings)
      await this.updateWorkerSchedules(nextName, schedules)
      await this.migrateWorkerRoutes(routes, nextName)
      await this.migrateWorkerDomains(domains, nextName)

      try {
        await this.deleteWorker(scriptName)
      } catch (e: unknown) {
        throw new Error(`新 Worker 已创建，但删除旧 Worker 失败：${e instanceof Error ? e.message : "未知错误"}`)
      }
    }
  async getWorkerCode(scriptName: string): Promise<string> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}/content/v2`,
      {
        method: "GET",
        headers: {
          ...this.getHeaders(),
          "Accept": "text/plain, application/javascript, text/javascript, */*",
          "Accept-Encoding": "identity",
        },
      }
    );

    if (!response.ok) {
      throw new Error("获取 Worker 代码失败");
    }
    const rawData = await response.data();
    const rawText = rawData.toDecodedString("utf8");
    const contentType = response.headers.get("Content-Type") || response.headers.get("content-type") || "";
    return this.extractWorkerCodeFromResponse(contentType, rawText);
  }

  async updateWorkerCode(scriptName: string, scriptContent: string): Promise<void> {
      const normalizedScript = this.normalizeWorkerScript(scriptContent)
      const url = `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}`
      const currentSettings = await this.getWorkerSettings(scriptName)
      const metadata = this.sanitizeWorkerMetadata(currentSettings)
      const { boundary, body } = this.buildWorkerMultipartBody(normalizedScript, metadata)
      const mHeaders = {
        ...this.getAuthHeaders(),
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
      }

      const mr = await fetch(url, { method: "PUT", headers: mHeaders, body })
      const mt = await mr.text()
      let mResponse: any
      try {
        mResponse = JSON.parse(mt)
      } catch {
        throw new Error(`保存失败 (HTTP ${mr.status}): ${mt.substring(0, 200)}`)
      }

      if (mr.status === 401 || mr.status === 403) {
        const errorMsg = mResponse.errors?.[0]?.message || "认证失败，请检查 Token 权限"
        throw new Error(errorMsg)
      }

      if (!mResponse.success) {
        const errors = (mResponse.errors || []).map((e: any) => e.message || JSON.stringify(e)).join("; ")
        const detail = mt.length <= 500 ? ` | ${mt}` : ""
        throw new Error((errors || `保存失败 (HTTP ${mr.status})`) + detail)
      }
    }
  async createWorker(scriptName: string, scriptContent: string): Promise<any> {
    const normalizedScript = this.normalizeWorkerScript(scriptContent);
    const url = `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}`;

    const headers = this.getHeaders();
    headers["Content-Type"] = "application/javascript";
    const r = await fetch(url, { method: "PUT", headers, body: normalizedScript });
    const text = await r.text();
    let response: any;
    try { response = JSON.parse(text); } catch {
      throw new Error(`创建失败 (HTTP ${r.status}): ${text.substring(0, 200)}`);
    }
    if (response.success) return response.result;

    const { boundary, body } = this.buildWorkerMultipartBody(normalizedScript);
    const mHeaders = {
      ...this.getAuthHeaders(),
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
    };
    const mr = await fetch(url, { method: "PUT", headers: mHeaders, body });
    const mt = await mr.text();
    let mResponse: any;
    try { mResponse = JSON.parse(mt); } catch {
      throw new Error(`创建失败 (HTTP ${mr.status}): ${mt.substring(0, 200)}`);
    }
    if (!mResponse.success) {
      const errors = (mResponse.errors || []).map((e: any) => e.message || JSON.stringify(e)).join("; ");
      const detail = mt.length <= 500 ? ` | ${mt}` : "";
      throw new Error((errors || `创建失败 (HTTP ${mr.status})`) + detail);
    }
    return mResponse.result;
  }

  async deleteWorker(scriptName: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/workers/scripts/${scriptName}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除 Worker 失败");
    }
  }

  /**
   * 新增站点：把域名交给 Cloudflare 管理。
   *
   * 创建后 zone 处于 pending，必须到域名注册商处把 NS 改成返回的 name_servers 才会激活。
   * type 默认 full（DNS 托管在 Cloudflare）；partial 是 CNAME 接入，需要企业版或合作伙伴方案。
   */
  async createZone(name: string, type: "full" | "partial" = "full"): Promise<ZoneInfo> {
    const response = await this.jsonFetch(`${this.base_url}/client/v4/zones`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ name, type, account: { id: this.accountId } }),
    });

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "添加域名失败"));
    }
    return response.result;
  }

  // ---- Custom Domains ----

  /**
   * 列出某个 Worker / Pages 项目已绑定的自定义域名。
   * 两套接口的返回结构不同，统一归一成 CustomDomainInfo 再给界面。
   */
  async getCustomDomains(name: string, isPages: boolean): Promise<CustomDomainInfo[]> {
    if (isPages) {
      const response = await this.jsonFetch(
        `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${encodeURIComponent(name)}/domains`,
        { method: "GET", headers: this.getHeaders() }
      );

      if (!response.success) {
        throw new Error(this.formatCloudflareErrors(response, "获取自定义域名失败"));
      }

      return (response.result || []).map((d: any): CustomDomainInfo => ({
        // Pages 的删除接口按域名走，所以这里用 name 当 id
        id: d.name || "",
        hostname: d.name || "",
        source: "pages",
        status: d.status,
        certificate_authority: d.certificate_authority,
        created_on: d.created_on,
      }));
    }

    const url = `${this.base_url}/client/v4/accounts/${this.accountId}/workers/domains`;
    const options = { method: "GET", headers: this.getHeaders() };
    const response = await this.jsonFetch(`${url}?service=${encodeURIComponent(name)}`, options);
    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "获取 Worker 自定义域名失败"));
    }

    const matches = (d: any) => typeof d.service === "string" &&
      d.service.toLowerCase() === name.toLowerCase();
    let list = (Array.isArray(response.result) ? response.result : [])
      .filter((d: any) => !d.service || matches(d));
    if (list.length === 0) {
      const all = await this.jsonFetch(url, options);
      if (!all.success) {
        throw new Error(this.formatCloudflareErrors(all, "读取账户自定义域名失败"));
      }
      list = (Array.isArray(all.result) ? all.result : []).filter(matches);
    }

    return list.map((d: any): CustomDomainInfo => ({
      id: d.id || "",
      hostname: d.hostname || "",
      source: "worker",
      zone_id: d.zone_id,
      zone_name: d.zone_name,
      environment: d.environment,
    }));
  }

  /**
   * 给 Worker 绑定自定义域名。zoneId 必须是 hostname 所属的 zone，
   * 由调用方从 getZones() 里选，避免这里再猜后缀。
   */
  async attachWorkerCustomDomain(
    scriptName: string,
    hostname: string,
    zoneId: string,
    environment = "production"
  ): Promise<CustomDomainInfo> {
    const response = await this.jsonFetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/workers/domains`,
      {
        method: "PUT",
        headers: this.getHeaders(),
        body: JSON.stringify({
          hostname,
          service: scriptName,
          zone_id: zoneId,
          environment,
        }),
      }
    );

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "绑定自定义域名失败"));
    }

    const d = response.result || {};
    return {
      id: d.id || "",
      hostname: d.hostname || hostname,
      source: "worker",
      zone_id: d.zone_id || zoneId,
      zone_name: d.zone_name,
      environment: d.environment || environment,
    };
  }

  /** 给 Pages 项目绑定自定义域名。 */
  async attachPagesCustomDomain(projectName: string, hostname: string): Promise<CustomDomainInfo> {
    const response = await this.jsonFetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}/domains`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({ name: hostname }),
      }
    );

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "绑定自定义域名失败"));
    }

    const d = response.result || {};
    return {
      id: d.name || hostname,
      hostname: d.name || hostname,
      source: "pages",
      status: d.status,
      certificate_authority: d.certificate_authority,
      created_on: d.created_on,
    };
  }

  /** 解绑自定义域名。Worker 用不可变 ID，Pages 用域名本身。 */
  async detachCustomDomain(name: string, domain: CustomDomainInfo): Promise<void> {
    const url = domain.source === "pages"
      ? `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${name}/domains/${encodeURIComponent(domain.hostname)}`
      : `${this.base_url}/client/v4/accounts/${this.accountId}/workers/domains/${domain.id}`;

    const response = await this.jsonFetch(url, { method: "DELETE", headers: this.getHeaders() });

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "解绑自定义域名失败"));
    }
  }

  // ---- Zones ----

  async getZones(): Promise<ZoneInfo[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones?per_page=50`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取域名列表失败");
    }
    return response.result || [];
  }

  // ---- DNS ----

  async getDnsRecords(zoneId: string): Promise<DnsRecord[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/dns_records?per_page=100`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 DNS 记录失败");
    }
    return response.result || [];
  }

  async createDnsRecord(zoneId: string, record: DnsRecordInput): Promise<DnsRecord> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/dns_records`,
      { method: "POST", headers: this.getHeaders(), body: JSON.stringify(record) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "创建 DNS 记录失败");
    }
    return response.result;
  }

  async updateDnsRecord(zoneId: string, recordId: string, record: DnsRecordInput): Promise<DnsRecord> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/dns_records/${recordId}`,
      { method: "PUT", headers: this.getHeaders(), body: JSON.stringify(record) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新 DNS 记录失败");
    }
    return response.result;
  }

  async deleteDnsRecord(zoneId: string, recordId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/dns_records/${recordId}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除 DNS 记录失败");
    }
  }

  // ---- Page Rules ----

  async getPageRules(zoneId: string): Promise<PageRule[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/pagerules?status=active,disabled`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取页面规则失败");
    }
    return response.result || [];
  }

  async createPageRule(zoneId: string, rule: PageRuleInput): Promise<PageRule> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/pagerules`,
      { method: "POST", headers: this.getHeaders(), body: JSON.stringify(rule) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "创建页面规则失败");
    }
    return response.result;
  }

  async updatePageRule(zoneId: string, ruleId: string, rule: PageRuleInput): Promise<PageRule> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/pagerules/${ruleId}`,
      { method: "PUT", headers: this.getHeaders(), body: JSON.stringify(rule) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新页面规则失败");
    }
    return response.result;
  }

  async deletePageRule(zoneId: string, ruleId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/pagerules/${ruleId}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除页面规则失败");
    }
  }

  // ---- SSL/TLS ----

  async getSslSetting(zoneId: string): Promise<SslSetting> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/settings/ssl`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 SSL 设置失败");
    }
    return response.result;
  }

  async updateSslSetting(zoneId: string, value: string): Promise<SslSetting> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/settings/ssl`,
      { method: "PATCH", headers: this.getHeaders(), body: JSON.stringify({ value }) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新 SSL 设置失败");
    }
    return response.result;
  }

  async getCertificatePacks(zoneId: string): Promise<CertificatePack[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/ssl/certificate_packs?status=active`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取证书包失败");
    }
    return response.result || [];
  }

  // ---- Cache ----

  async purgeAllCache(zoneId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/purge_cache`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({ purge_everything: true }),
      }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "清除缓存失败");
    }
  }

  async purgeFileCache(zoneId: string, files: string[]): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/purge_cache`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({ files }),
      }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "清除缓存失败");
    }
  }

  // ---- Firewall ----

  async getFirewallRules(zoneId: string): Promise<FirewallRule[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/firewall/rules`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取防火墙规则失败");
    }
    return response.result || [];
  }

  async createFirewallRule(zoneId: string, rules: FirewallRuleInput[]): Promise<FirewallRule[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/firewall/rules`,
      { method: "POST", headers: this.getHeaders(), body: JSON.stringify(rules) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "创建防火墙规则失败");
    }
    return response.result || [];
  }

  async updateFirewallRule(zoneId: string, ruleId: string, rule: FirewallRuleInput & { id: string; filter: { id: string; expression: string; paused?: boolean } }): Promise<FirewallRule> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/firewall/rules/${ruleId}`,
      { method: "PUT", headers: this.getHeaders(), body: JSON.stringify(rule) }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "更新防火墙规则失败");
    }
    return response.result;
  }

  async deleteFirewallRule(zoneId: string, ruleId: string): Promise<void> {
    const response = await fetch(
      `${this.base_url}/client/v4/zones/${zoneId}/firewall/rules/${ruleId}`,
      { method: "DELETE", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "删除防火墙规则失败");
    }
  }

  // ---- Analytics ----

  async getZoneAnalytics(zoneId: string, since: string, until: string): Promise<AnalyticsData> {
    // zone 级别查询，全权限令牌
    const query = `{
      viewer {
        zones(filter: {zoneTag: "${zoneId}"}) {
          httpRequests1dGroups(limit: 100, filter: {date_geq: "${since}", date_lt: "${until}"}) {
            sum {
              requests
              cachedRequests
              bytes
              cachedBytes
              threats
              pageViews
              responseStatusMap {
                edgeResponseStatus
                requests
              }
            }
            uniq {
              uniques
            }
          }
        }
      }
    }`;

    const response = await fetch(`${this.base_url}/client/v4/graphql`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ query }),
    }).then((r: any) => r.json());

    if (response.errors && response.errors.length > 0) {
      throw new Error(response.errors[0].message || "查询失败");
    }

    const groups = response.data?.viewer?.zones?.[0]?.httpRequests1dGroups || [];

    let requests = 0;
    let cachedRequests = 0;
    let bandwidth = 0;
    let cachedBandwidth = 0;
    let threats = 0;
    let pageViews = 0;
    let uniqueVisitors = 0;
    const statusAcc: Record<number, number> = {};

    for (const g of groups) {
      requests += g.sum?.requests || 0;
      cachedRequests += g.sum?.cachedRequests || 0;
      bandwidth += g.sum?.bytes || 0;
      cachedBandwidth += g.sum?.cachedBytes || 0;
      threats += g.sum?.threats || 0;
      pageViews += g.sum?.pageViews || 0;
      uniqueVisitors += g.uniq?.uniques || 0;
      for (const s of g.sum?.responseStatusMap || []) {
        statusAcc[s.edgeResponseStatus] = (statusAcc[s.edgeResponseStatus] || 0) + s.requests;
      }
    }

    const statusMap = Object.entries(statusAcc)
      .map(([status, count]) => ({ status: Number(status), count: count as number }))
      .sort((a, b) => b.count - a.count);

    return { requests, cachedRequests, bandwidth, cachedBandwidth, threats, pageViews, uniqueVisitors, statusMap };
  }

  async getWorkerAnalytics(scriptName: string, days: number = 1): Promise<WorkerAnalyticsSummary> {
    const now = new Date();
    const endDate = now.toISOString();
    const start = new Date(now);
    start.setDate(start.getDate() - days);
    start.setUTCHours(0, 0, 0, 0);
    const startDate = start.toISOString();

    const groupBy = days <= 1 ? "datetimeHour" : "date";

    // 时间序列查询，使用精确 scriptName 过滤
    const timeSeriesRes = await this.jsonFetch(`${this.base_url}/client/v4/graphql`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        query: `{
          viewer {
            accounts(filter: {accountTag: "${this.accountId}"}) {
              workersInvocationsAdaptive(limit: 10000, filter: {datetime_geq: "${startDate}", datetime_leq: "${endDate}", scriptName: "${scriptName}"}) {
                dimensions { ${groupBy} scriptName status }
                sum { requests errors subrequests }
                quantiles { cpuTimeP50 cpuTimeP99 }
              }
            }
          }
        }`,
      }),
    });

    const errors = timeSeriesRes?.errors;
    if (errors && errors.length > 0) {
      console.log("Worker analytics GraphQL error:", JSON.stringify(errors));
    }

    const raw: any[] = timeSeriesRes?.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive || [];
    console.log("[Analytics] raw count:", raw.length, "groupBy:", groupBy, "scriptName:", scriptName);
    if (raw.length > 0) {
      console.log("[Analytics] first item:", JSON.stringify(raw[0]));
    } else {
      console.log("[Analytics] full response:", JSON.stringify(timeSeriesRes?.data?.viewer?.accounts?.[0]))
    }

    return this.aggregateInvocationAnalytics(raw, groupBy);
  }

  async getPagesAnalytics(projectName: string, days: number = 1): Promise<WorkerAnalyticsSummary> {
    const now = new Date();
    const endDate = now.toISOString();
    const start = new Date(now);
    start.setDate(start.getDate() - days);
    start.setUTCHours(0, 0, 0, 0);
    const startDate = start.toISOString();

    const groupBy = days <= 1 ? "datetimeHour" : "date";

    const timeSeriesRes = await this.jsonFetch(`${this.base_url}/client/v4/graphql`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        query: `{
          viewer {
            accounts(filter: {accountTag: "${this.accountId}"}) {
              pagesFunctionsInvocationsAdaptiveGroups(limit: 10000, filter: {datetime_geq: "${startDate}", datetime_leq: "${endDate}", scriptName: "${projectName}"}) {
                dimensions { ${groupBy} scriptName status }
                sum { requests errors subrequests }
                quantiles { cpuTimeP50 cpuTimeP99 }
              }
            }
          }
        }`,
      }),
    });

    const gqlErrors = timeSeriesRes?.errors;
    if (gqlErrors && gqlErrors.length > 0) {
      console.log("Pages analytics GraphQL error:", JSON.stringify(gqlErrors));
    }

    const raw: any[] = timeSeriesRes?.data?.viewer?.accounts?.[0]?.pagesFunctionsInvocationsAdaptiveGroups || [];

    return this.aggregateInvocationAnalytics(raw, groupBy);
  }

  async getPagesDeployments(projectName: string): Promise<PagesDeployment[]> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}/deployments?per_page=25`,
      { method: "GET", headers: this.getHeaders() }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "获取 Pages 部署列表失败");
    }

    return (response.result || []).map((d: any) => ({
      id: d.id || "",
      url: d.url,
      environment: d.environment,
      created_on: d.created_on,
      modified_on: d.modified_on,
      production_branch: d.production_branch,
      deployment_trigger: d.deployment_trigger,
      latest_stage: d.latest_stage,
      stages: d.stages,
      aliases: d.aliases,
      is_skipped: d.is_skipped,
      source: d.source,
    }));
  }

  async retryPagesDeployment(projectName: string, deploymentId: string): Promise<PagesDeployment> {
    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}/deployments/${deploymentId}/retry`,
      {
        method: "POST",
        headers: this.getHeaders(),
      }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(response.errors?.[0]?.message || "重试 Pages 部署失败");
    }

    const d = response.result || {};
    return {
      id: d.id || "",
      url: d.url,
      environment: d.environment,
      created_on: d.created_on,
      modified_on: d.modified_on,
      production_branch: d.production_branch,
      deployment_trigger: d.deployment_trigger,
      latest_stage: d.latest_stage,
      stages: d.stages,
      aliases: d.aliases,
      is_skipped: d.is_skipped,
      source: d.source,
    };
  }

  async createPagesDeployment(projectName: string, files: PagesUploadFile[], branch?: string): Promise<PagesDeployment> {
    if (!files || files.length === 0) {
      throw new Error("请选择至少一个文件后再部署");
    }

    // 高级模式特殊文件不能进资产 manifest，否则会被当成死的静态文件，
    // 边缘没有 Worker 运行 → 部署成功但访问 404。先把它们从 entries 中分流。
    const { entries } = await this.preparePagesUploadEntries(files)
    const manifest: Record<string, string> = {}
    const deploymentFormData = new FormData()
    const assetEntries: PagesUploadEntry[] = []

    let workerScript: string | undefined
    let routesJson: string | undefined
    let wranglerTomlText: string | undefined

    for (const entry of entries) {
      const fileData = Data.fromFile(entry.filePath)
      if (!fileData) {
        throw new Error(`无法读取文件: ${entry.relativePath}`)
      }

      // 配置文件：wrangler 本地读取后会剔除，绝不部署为静态资源。
      if (
        entry.relativePath === "/wrangler.toml"
        || entry.relativePath === "/wrangler.json"
        || entry.relativePath === "/wrangler.jsonc"
      ) {
        if (entry.relativePath === "/wrangler.toml") {
          wranglerTomlText = fileData.toRawString("utf-8") || undefined
        }
        continue
      }

      // _worker.js（高级模式）→ 作为 _worker.bundle 部署，不进 manifest。
      if (entry.relativePath === "/_worker.js") {
        workerScript = fileData.toRawString("utf-8") || ""
        continue
      }

      // _routes.json → 独立表单字段，不进 manifest。
      if (entry.relativePath === "/_routes.json") {
        routesJson = fileData.toRawString("utf-8") || ""
        continue
      }

      if (entry.relativePath === "/_headers" || entry.relativePath === "/_redirects") {
        deploymentFormData.append(entry.relativePath.slice(1), fileData, "text/plain; charset=utf-8", entry.relativePath.slice(1))
        continue
      }

      const hash = this.computePagesAssetHash(fileData, entry.relativePath)
      entry.hash = hash
      manifest[entry.relativePath] = hash
      assetEntries.push(entry)
    }

    const jwt = await this.getPagesUploadToken(projectName)
    await this.uploadPagesAssets(jwt, assetEntries)
    // 必须在创建部署「之前」提交资产哈希，否则部署引用的资产尚未登记到项目命名空间，
    // 边缘节点无法解析，导致部署成功但访问 404。
    await this.upsertPagesAssetHashes(jwt, assetEntries.map((entry) => entry.hash))

    deploymentFormData.append("manifest", JSON.stringify(manifest))

    // 组装 _worker.bundle（高级模式）。compatibility 设置取自 wrangler.toml。
    if (workerScript !== undefined) {
      const compat = wranglerTomlText
        ? this.parseWranglerToml(wranglerTomlText)
        : {}
      const bundle = this.buildPagesWorkerBundle(workerScript, compat)
      deploymentFormData.append(
        "_worker.bundle",
        bundle.body,
        `multipart/form-data; boundary=${bundle.boundary}`,
        "_worker.bundle"
      )

      if (routesJson !== undefined) {
        const routesData = Data.fromRawString(routesJson, "utf-8")
        if (routesData) {
          deploymentFormData.append("_routes.json", routesData, "application/json", "_routes.json")
        }
      }
    }

    const normalizedBranch = branch?.trim()
    if (normalizedBranch) {
      deploymentFormData.append("branch", normalizedBranch)
    }

    const response = await fetch(
      `${this.base_url}/client/v4/accounts/${this.accountId}/pages/projects/${projectName}/deployments`,
      {
        method: "POST",
        headers: this.getAuthHeaders(),
        body: deploymentFormData,
      }
    ).then((r: any) => r.json());

    if (!response.success) {
      throw new Error(this.formatCloudflareErrors(response, "Pages 部署失败"));
    }

    const d = response.result || {};
    return {
      id: d.id || "",
      url: d.url,
      environment: d.environment,
      created_on: d.created_on,
      modified_on: d.modified_on,
      latest_stage: d.latest_stage,
      stages: d.stages,
      aliases: d.aliases,
    };
  }
}

export const api = new API();
