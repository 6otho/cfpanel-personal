import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  useEffect,
  useObservable,
} from "scripting"
import {
  api,
  PagesDeployment,
  PagesProjectDetail,
  PagesUploadFile,
  PAGES_DIRECT_UPLOAD_MAX_BYTES,
  PAGES_DIRECT_UPLOAD_WARNING_BYTES,
} from "../util/api"
import { yellow } from "../util/const"
import { formatBytes } from "../util/format"

function getStageStatusIcon(status?: string): string {
  switch (status) {
    case "success": return "checkmark.circle.fill"
    case "active": return "arrow.triangle.2.circlepath"
    case "failure": return "xmark.circle.fill"
    case "idle": return "clock"
    case "canceled": return "minus.circle.fill"
    case "skipped": return "forward.fill"
    default: return "questionmark.circle"
  }
}

function getStageStatusColor(status?: string): string {
  switch (status) {
    case "success": return "rgba(52, 199, 89, 1)"
    case "active": return "rgba(50, 173, 230, 1)"
    case "failure": return "rgba(255, 69, 58, 1)"
    case "idle": return "rgba(142, 142, 147, 1)"
    case "canceled": return "rgba(255, 159, 10, 1)"
    case "skipped": return "rgba(142, 142, 147, 1)"
    default: return "rgba(142, 142, 147, 1)"
  }
}

function getEnvLabel(env?: string): string {
  if (env === "production") return "生产"
  if (env === "preview") return "预览"
  return env || "未知"
}

function getEnvColor(env?: string): string {
  if (env === "production") return "rgba(52, 199, 89, 1)"
  if (env === "preview") return "rgba(50, 173, 230, 1)"
  return "rgba(142, 142, 147, 1)"
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/\/$/, "")
}

function basename(path: string): string {
  const normalized = normalizePath(path)
  const segments = normalized.split("/")
  return segments[segments.length - 1] || normalized
}

function dirname(path: string): string {
  const normalized = normalizePath(path)
  const index = normalized.lastIndexOf("/")
  if (index <= 0) {
    return normalized.startsWith("/") ? "/" : ""
  }
  return normalized.slice(0, index)
}

function getCommonDirectory(paths: string[]): string {
  if (paths.length <= 1) return dirname(paths[0] || "")

  let current = dirname(paths[0])
  while (current) {
    const prefix = current === "/" ? "/" : current + "/"
    if (paths.every((path) => {
      const normalized = normalizePath(path)
      return normalized === current || normalized.startsWith(prefix)
    })) {
      return current
    }
    current = dirname(current)
    if (current === "/") {
      return "/"
    }
  }
  return ""
}

function relativePathFromRoot(root: string, filePath: string): string {
  const normalizedRoot = normalizePath(root)
  const normalizedPath = normalizePath(filePath)
  if (!normalizedRoot) return basename(normalizedPath)
  const prefix = normalizedRoot === "/" ? "/" : normalizedRoot + "/"
  if (normalizedPath.startsWith(prefix)) {
    return normalizedPath.slice(prefix.length)
  }
  return basename(normalizedPath)
}

function shouldSkipRelativePath(relativePath: string): boolean {
  const segments = relativePath.split("/").filter(Boolean)
  const name = segments[segments.length - 1] || relativePath
  if (name === ".DS_Store" || name === "Thumbs.db") return true
  if (segments.includes("__MACOSX")) return true
  if (segments.includes(".git")) return true
  return false
}

function buildFilesFromSelection(filePaths: string[]): PagesUploadFile[] {
  const normalizedPaths = Array.from(new Set(filePaths.map((item) => normalizePath(item))))
  const root = getCommonDirectory(normalizedPaths)
  return normalizedPaths
    .map((filePath) => ({
      filePath,
      relativePath: relativePathFromRoot(root, filePath),
    }))
    .filter((item) => item.relativePath && !shouldSkipRelativePath(item.relativePath))
    .sort((a, b) => a.relativePath.localeCompare(b.relativePath, "zh-CN"))
}

async function collectDirectoryFiles(dirPath: string): Promise<PagesUploadFile[]> {
  const normalizedDir = normalizePath(dirPath)
  const items = await FileManager.readDirectory(normalizedDir, true)
  const files: PagesUploadFile[] = []

  for (const item of items) {
    const fullPath = item.startsWith(normalizedDir)
      ? normalizePath(item)
      : normalizePath(normalizedDir + "/" + item)

    let isReadableFile = false
    try {
      const stat = await FileManager.stat(fullPath)
      isReadableFile = stat.type === "file"
    } catch {}

    if (!isReadableFile) {
      try {
        isReadableFile = await FileManager.isFile(fullPath)
      } catch {}
    }

    if (!isReadableFile) {
      isReadableFile = Data.fromFile(fullPath) !== null
    }

    if (!isReadableFile) continue

    const relativePath = relativePathFromRoot(normalizedDir, fullPath)
    if (!relativePath || shouldSkipRelativePath(relativePath)) continue

    files.push({ filePath: fullPath, relativePath })
  }

  return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, "zh-CN"))
}

function isZipArchivePath(path: string): boolean {
  return normalizePath(path).toLowerCase().endsWith(".zip")
}

function buildTempDirectoryPath(prefix: string): string {
  const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  return normalizePath(FileManager.temporaryDirectory + `/${prefix}-${suffix}`)
}

function normalizeArchiveEntryPath(entryPath: string): string {
  const cleaned = normalizePath(entryPath)
    .replace(/^\.\/+/, "")
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment && segment !== ".")
    .join("/")

  if (!cleaned || cleaned.split("/").includes("..")) {
    return ""
  }

  return cleaned
}

async function buildFilesFromArchive(archivePath: string): Promise<{ files: PagesUploadFile[]; cleanupPath: string }> {
  const extractRoot = buildTempDirectoryPath("cfpanel-pages-archive")
  await FileManager.createDirectory(extractRoot, true)
  const archive = Archive.openForMode(archivePath, "read", { pathEncoding: "utf-8" })
  const archiveEntries = archive.entries("utf-8")
  const rawFileEntries = archiveEntries
    .filter((entry: ArchiveEntry) => entry.type === "file")
    .map((entry: ArchiveEntry) => ({
      sourcePath: entry.path,
      normalizedPath: normalizeArchiveEntryPath(entry.path),
    }))
    .filter((entry) => entry.normalizedPath && !shouldSkipRelativePath(entry.normalizedPath))

  if (rawFileEntries.length === 0) {
    throw new Error("压缩包中没有可部署的文件")
  }

  const root = getCommonDirectory(rawFileEntries.map((entry) => entry.normalizedPath))
  const files: PagesUploadFile[] = []

  for (const entry of rawFileEntries) {
    const relativePath = relativePathFromRoot(root, entry.normalizedPath)
    if (!relativePath || shouldSkipRelativePath(relativePath)) continue

    const outputPath = normalizePath(extractRoot + "/" + relativePath)
    const parentDir = dirname(outputPath)
    if (parentDir) {
      await FileManager.createDirectory(parentDir, true)
    }

    const file = FileEntity.openNewForWriting(outputPath)
    try {
      await archive.extract(entry.sourcePath, (data: Data) => {
        file.write(data)
      })
    } finally {
      file.close()
    }
    files.push({
      filePath: outputPath,
      relativePath,
    })
  }

  if (files.length === 0) {
    throw new Error("压缩包中没有可部署的文件")
  }

  return {
    files,
    cleanupPath: extractRoot,
  }
}

function summarizeFiles(files: PagesUploadFile[]): string {
  const lines = files.slice(0, 20).map((item) => {
    if (item.relativePath === "_worker.js") return `${item.relativePath}（作为 Worker 部署）`
    if (item.relativePath === "wrangler.toml") return `${item.relativePath}（仅读取配置，不部署）`
    if (item.relativePath === "wrangler.json" || item.relativePath === "wrangler.jsonc") {
      return `${item.relativePath}（忽略，不部署）`
    }
    return item.relativePath
  })
  if (files.length > 20) {
    lines.push(`... 还有 ${files.length - 20} 个文件`)
  }
  return lines.join("\n")
}

async function getUploadTotalBytes(files: PagesUploadFile[]): Promise<number> {
  let total = 0
  let validCount = 0

  for (const file of files) {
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

    if (fileSize < 0) continue

    total += fileSize
    validCount += 1
  }

  if (validCount === 0) {
    throw new Error("没有找到可部署的有效文件")
  }

  return total
}

async function confirmDeployment(
  projectName: string,
  files: PagesUploadFile[],
  totalBytes: number,
  requestedBranch: string,
  productionBranch?: string
): Promise<boolean> {
  const normalizedRequestedBranch = requestedBranch.trim()
  const normalizedProductionBranch = productionBranch?.trim() || ""
  const isProductionDeploy = !normalizedRequestedBranch || (normalizedProductionBranch && normalizedRequestedBranch === normalizedProductionBranch)
  const deployTarget = isProductionDeploy
    ? `生产环境${normalizedProductionBranch ? `（生产分支 ${normalizedProductionBranch}）` : ""}`
    : `预览分支 ${normalizedRequestedBranch}`
  const sizeDescription = formatBytes(totalBytes)
  const limitDescription = formatBytes(PAGES_DIRECT_UPLOAD_MAX_BYTES)
  const sizeWarning = totalBytes >= PAGES_DIRECT_UPLOAD_WARNING_BYTES
    ? `\n\n注意：本次上传约 ${sizeDescription}，已接近直接上传的内存敏感区间。若目录较大，建议改用 Wrangler 部署。`
    : ""
  const sizeLimitHint = totalBytes > PAGES_DIRECT_UPLOAD_MAX_BYTES
    ? `\n\n当前大小已超过直接上传上限 ${limitDescription}。`
    : ""

  return Dialog.confirm({
    title: "确认部署",
    message: `将向 ${projectName} 发起 ${deployTarget} 部署，共 ${files.length} 个文件，约 ${sizeDescription}：\n\n${summarizeFiles(files)}${sizeWarning}${sizeLimitHint}`,
    cancelLabel: "取消",
    confirmLabel: "部署",
  })
}

async function validateFunctionsUpload(
  files: PagesUploadFile[],
  detail: PagesProjectDetail | null
): Promise<boolean> {
  const hasFunctionsDirectory = files.some((item) => item.relativePath.startsWith("functions/"))
  if (!hasFunctionsDirectory) {
    return true
  }

  await Dialog.alert({
    title: "Functions 目录暂不支持",
    message: detail?.uses_functions
      ? "当前项目已启用 Pages Functions。Cloudflare Direct Upload 不会像 Wrangler 那样编译 /functions 目录，请改用 Wrangler 部署，或只上传静态资源与 _worker.js。"
      : "Direct Upload 不会编译 /functions 目录。请改用 Wrangler 部署，或只上传静态资源与 _worker.js。",
  })
  return false
}

// CFPanel 没有打包器（esbuild）。若 _worker.js 含对本地文件的裸 import，
// 无法解析为多模块 bundle，会部署出无法运行的 Worker → 404。检测到即告警中止，
// 让用户先用构建工具产出单文件 _worker.js（或改用 Wrangler）。
function workerHasLocalImports(scriptContent: string): boolean {
  const stripped = scriptContent
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
  // import ... from "./x" / "../x"  以及  require("./x")
  return /\bimport\b[^;\n]*?\bfrom\s*["'](?:\.\.?\/)[^"']*["']/.test(stripped)
    || /\bimport\s*["'](?:\.\.?\/)[^"']*["']/.test(stripped)
    || /\brequire\s*\(\s*["'](?:\.\.?\/)[^"']*["']\s*\)/.test(stripped)
}

async function validateWorkerUpload(files: PagesUploadFile[]): Promise<boolean> {
  const worker = files.find((item) => item.relativePath === "_worker.js")
  if (!worker) return true

  const data = Data.fromFile(worker.filePath)
  const script = data ? data.toRawString("utf-8") || "" : ""
  if (workerHasLocalImports(script)) {
    await Dialog.alert({
      title: "无法部署多模块 _worker.js",
      message:
        "检测到 _worker.js 引用了本地模块（相对路径 import / require）。CFPanel 无法像 Wrangler 那样打包多个文件，"
        + "请先用构建工具产出单文件 _worker.js，或改用 Wrangler 部署。",
    })
    return false
  }
  return true
}

export function View({ projectName }: { projectName: string }) {
  const dismiss = Navigation.useDismiss()
  return (
    <NavigationStack>
      <DeployView
        projectName={projectName}
        navigationTitle={projectName + " 部署管理"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
        }}
      />
    </NavigationStack>
  )
}

function DeployView({ projectName }: { projectName: string }) {
  const deployments = useObservable<PagesDeployment[]>([])
  const projectDetail = useObservable<PagesProjectDetail | null>(null)
  const deployBranch = useObservable<string>("")
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)
  const deploying = useObservable<boolean>(false)

  async function fetchDeployments() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const [deploymentsResult, detailResult] = await Promise.allSettled([
        api.getPagesDeployments(projectName),
        api.getPagesProjectDetail(projectName),
      ])

      if (deploymentsResult.status === "rejected") {
        throw deploymentsResult.reason
      }

      deployments.setValue(deploymentsResult.value)

      if (detailResult.status === "fulfilled") {
        projectDetail.setValue(detailResult.value)
      }
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "获取部署列表失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchDeployments()
  }, [])

  async function deployFiles(files: PagesUploadFile[]) {
    if (files.length === 0) {
      await Dialog.alert({ message: "没有找到可部署的文件" })
      return
    }

    if (!(await validateFunctionsUpload(files, projectDetail.value))) {
      return
    }

    if (!(await validateWorkerUpload(files))) {
      return
    }

    let totalBytes = 0
    try {
      totalBytes = await getUploadTotalBytes(files)
    } catch (e) {
      await Dialog.alert({
        title: "读取文件信息失败",
        message: e instanceof Error ? e.message : "无法统计待上传文件大小",
      })
      return
    }

    if (totalBytes > PAGES_DIRECT_UPLOAD_MAX_BYTES) {
      await Dialog.alert({
        title: "上传目录过大",
        message: `本次上传约 ${formatBytes(totalBytes)}，超过直接上传上限 ${formatBytes(PAGES_DIRECT_UPLOAD_MAX_BYTES)}。为避免脚本运行时内存过高，请改用 Wrangler 部署或缩小上传目录。`,
      })
      return
    }

    const requestedBranch = deployBranch.value.trim()
    const productionBranch = projectDetail.value?.production_branch?.trim() || ""
    const effectiveBranch = requestedBranch || productionBranch
    const expectedEnvironment = !requestedBranch || (productionBranch && requestedBranch === productionBranch)
      ? "production"
      : "preview"
    const confirmed = await confirmDeployment(
      projectName,
      files,
      totalBytes,
      requestedBranch,
      productionBranch
    )
    if (!confirmed) return

    try {
      deploying.setValue(true)
      const result = await api.createPagesDeployment(projectName, files, effectiveBranch || undefined)
      const actualEnvironment = result.environment || expectedEnvironment
      const environmentNote = actualEnvironment !== expectedEnvironment
        ? `\n注意：Cloudflare 返回的部署环境是 ${getEnvLabel(actualEnvironment)}，与当前预期不一致，请检查项目的 production branch 设置。`
        : ""
      await Dialog.alert({
        title: "部署成功",
        message: `部署 ID: ${result.id}\n环境: ${getEnvLabel(actualEnvironment)}${result.url ? "\nURL: " + result.url : ""}${environmentNote}`,
      })
      await fetchDeployments()
    } catch (e) {
      await Dialog.alert({
        title: "部署失败",
        message: e instanceof Error ? e.message : "文件上传部署失败",
      })
    } finally {
      deploying.setValue(false)
      DocumentPicker.stopAcessingSecurityScopedResources()
    }
  }

  async function handleUploadFiles() {
    try {
      const files = await DocumentPicker.pickFiles({
        allowsMultipleSelection: true,
        types: [
          "public.item",
          "public.data",
          "public.content",
          "public.text",
          "public.image",
          "public.html",
          "com.netscape.javascript-source",
          "public.json",
          "public.xml",
          "public.plain-text",
        ],
      })
      if (!files || files.length === 0) return

      if (files.length === 1 && isZipArchivePath(files[0])) {
        let cleanupPath = ""
        try {
          const result = await buildFilesFromArchive(files[0])
          cleanupPath = result.cleanupPath
          await deployFiles(result.files)
        } finally {
          if (cleanupPath) {
            try {
              await FileManager.remove(cleanupPath)
            } catch {}
          }
        }
        return
      }

      if (files.some((path) => isZipArchivePath(path))) {
        await Dialog.alert({
          title: "检测到 ZIP 压缩包",
          message: "如果你要上传整个构建产物，请使用“选择 ZIP 压缩包上传”入口；多文件上传只适用于直接选择静态文件。",
        })
        return
      }

      await deployFiles(buildFilesFromSelection(files))
    } finally {
      DocumentPicker.stopAcessingSecurityScopedResources()
    }
  }

  async function handleUploadArchive() {
    let cleanupPath = ""

    try {
      const files = await DocumentPicker.pickFiles({
        types: ["public.zip-archive"],
      })
      if (!files || files.length === 0) return

      const archivePath = files[0]
      if (!isZipArchivePath(archivePath)) {
        await Dialog.alert({ message: "当前只支持 ZIP 压缩包，请重新选择 .zip 文件" })
        return
      }

      const result = await buildFilesFromArchive(archivePath)
      cleanupPath = result.cleanupPath
      await deployFiles(result.files)
    } catch (e) {
      await Dialog.alert({
        title: "压缩包读取失败",
        message: e instanceof Error ? e.message : "无法解压并读取 ZIP 压缩包",
      })
    } finally {
      if (cleanupPath) {
        try {
          await FileManager.remove(cleanupPath)
        } catch {}
      }
      DocumentPicker.stopAcessingSecurityScopedResources()
    }
  }

  async function handleUploadDirectory() {
    try {
      const dirPath = await DocumentPicker.pickDirectory()
      if (!dirPath) return

      const files = await collectDirectoryFiles(dirPath)
      if (files.length === 0) {
        await Dialog.alert({ message: "目录中没有可部署的文件" })
        return
      }

      await deployFiles(files)
    } finally {
      DocumentPicker.stopAcessingSecurityScopedResources()
    }
  }

  if (loading.value && deployments.value.length === 0) {
    return <ProgressView />
  }

  if (error.value && deployments.value.length === 0) {
    return (
      <VStack padding={20} spacing={10}>
        <Text foregroundStyle={"red"}>{error.value}</Text>
        <Button title={"重试"} action={fetchDeployments} />
      </VStack>
    )
  }

  return (
    <List refreshable={fetchDeployments}>
      <Section
        header={<Text font={"headline"}>部署配置</Text>}
        footer={
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            留空表示生产部署；填写分支名则创建预览部署。目录上传会递归保留相对路径，并自动生成 Pages manifest。
          </Text>
        }
      >
        <TextField
          title={"预览分支（可选）"}
          value={deployBranch}
          prompt={projectDetail.value?.production_branch
            ? `留空表示生产部署（生产分支 ${projectDetail.value.production_branch}）`
            : "留空表示生产部署"}
        />
        {projectDetail.value?.production_branch ? (
          <HStack>
            <Text>生产分支</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"}>{projectDetail.value.production_branch}</Text>
          </HStack>
        ) : null}
        {projectDetail.value?.subdomain ? (
          <HStack>
            <Text>项目域名</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"}>{projectDetail.value.subdomain}</Text>
          </HStack>
        ) : null}
      </Section>

      {projectDetail.value?.uses_functions ? (
        <Section title={"Functions 提示"}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            当前项目启用了 Pages Functions。这里的直接上传适合静态文件和 `_worker.js`，如果你要部署 `/functions` 目录，请改用 Wrangler，否则 Cloudflare 不会进行 Functions 编译。
          </Text>
        </Section>
      ) : null}

      <Section
        header={<Text font={"headline"}>新建部署</Text>}
        footer={
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            支持 ZIP 压缩包、整个构建目录或多文件上传。上传时会保留目录结构、静态资源路径，以及 `_headers`、`_redirects`、`.well-known/*` 这类文件。
          </Text>
        }
      >
        {deploying.value ? (
          <HStack padding={{ vertical: 12 }} frame={{ maxWidth: "infinity" }}>
            <ProgressView />
            <Text foregroundStyle={"secondaryLabel"}>正在上传并创建部署...</Text>
          </HStack>
        ) : (
          <>
            <Button action={handleUploadArchive} buttonStyle={"plain"}>
              <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"archivebox.fill"} foregroundStyle={yellow} />
                <Text>选择 ZIP 压缩包上传</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
            <Button action={handleUploadDirectory} buttonStyle={"plain"}>
              <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"folder.badge.arrow.up"} foregroundStyle={yellow} />
                <Text>选择目录上传</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
            <Button action={handleUploadFiles} buttonStyle={"plain"}>
              <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"doc.badge.arrow.up"} foregroundStyle={yellow} />
                <Text>选择多文件上传</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
          </>
        )}
      </Section>

      <Section
        header={<Text font={"headline"}>部署历史</Text>}
        footer={
          deployments.value.length > 0 ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              显示最近 {deployments.value.length} 条部署记录
            </Text>
          ) : undefined
        }
      >
        {deployments.value.length === 0 ? (
          <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity" }}>
            <Image systemName={"tray"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
            <Text foregroundStyle={"secondaryLabel"}>暂无部署记录</Text>
          </VStack>
        ) : (
          deployments.value.map((deployment: PagesDeployment, index: number) => (
            <DeploymentRow key={index} deployment={deployment} />
          ))
        )}
      </Section>
    </List>
  )
}

function DeploymentRow({ deployment }: { deployment: PagesDeployment }) {
  const stageStatus = deployment.latest_stage?.status
  const stageIcon = getStageStatusIcon(stageStatus)
  const stageColor = getStageStatusColor(stageStatus)

  const envLabel = getEnvLabel(deployment.environment)
  const envColor = getEnvColor(deployment.environment)

  const branch = deployment.deployment_trigger?.metadata?.branch
  const commitMessage = deployment.deployment_trigger?.metadata?.commit_message
  const commitHash = deployment.deployment_trigger?.metadata?.commit_hash

  async function handleTap() {
    const details: string[] = []
    details.push(`部署 ID: ${deployment.id}`)
    if (deployment.url) details.push(`URL: ${deployment.url}`)
    details.push(`环境: ${envLabel}`)
    if (branch) details.push(`分支: ${branch}`)
    if (commitMessage) details.push(`提交信息: ${commitMessage}`)
    if (commitHash) details.push(`Commit: ${commitHash.substring(0, 8)}`)
    if (deployment.created_on) details.push(`创建: ${new Date(deployment.created_on).toLocaleString("zh-CN")}`)

    if (deployment.stages && deployment.stages.length > 0) {
      details.push("")
      details.push("── 部署阶段 ──")
      for (const stage of deployment.stages) {
        const status = stage.status || "unknown"
        details.push(`${stage.name || "unknown"}: ${status}`)
      }
    }

    if (deployment.aliases && deployment.aliases.length > 0) {
      details.push("")
      details.push("── 别名 ──")
      for (const alias of deployment.aliases) {
        details.push(alias)
      }
    }

    const actions: { label: string; destructive?: boolean }[] = [
      { label: "复制 URL" },
      { label: "复制部署 ID" },
    ]

    const actionIndex = await Dialog.actionSheet({
      title: "部署详情",
      message: details.join("\n"),
      actions,
    })

    if (actionIndex === 0 && deployment.url) {
      Pasteboard.setString(deployment.url)
      Dialog.alert({ message: "URL 已复制" })
    } else if (actionIndex === 1) {
      Pasteboard.setString(deployment.id)
      Dialog.alert({ message: "部署 ID 已复制" })
    }
  }

  return (
    <Button action={handleTap} buttonStyle={"plain"}>
      <VStack padding={{ vertical: 8 }} spacing={6} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
        <HStack spacing={8}>
          <Image systemName={stageIcon} foregroundStyle={stageColor as any} font={"subheadline"} />
          <VStack alignment={"leading"} spacing={2}>
            <HStack spacing={6}>
              <Text font={"subheadline"} fontWeight={"medium"} lineLimit={1}>
                {deployment.id.substring(0, 8)}...
              </Text>
              <Text
                font={"caption2"}
                foregroundStyle={envColor as any}
                bold
              >
                {envLabel}
              </Text>
            </HStack>
            {branch ? (
              <HStack spacing={4}>
                <Image systemName={"arrow.triangle.branch"} foregroundStyle={"secondaryLabel"} font={"caption2"} />
                <Text font={"caption"} foregroundStyle={"secondaryLabel"} lineLimit={1}>{branch}</Text>
              </HStack>
            ) : null}
          </VStack>
          <Spacer />
          <VStack alignment={"trailing"} spacing={2}>
            {deployment.latest_stage?.name ? (
              <Text font={"caption2"} foregroundStyle={stageColor as any}>
                {deployment.latest_stage.name}
              </Text>
            ) : null}
            {deployment.created_on ? (
              <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
                {new Date(deployment.created_on).toLocaleString("zh-CN", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            ) : null}
          </VStack>
        </HStack>
        {commitMessage ? (
          <Text font={"caption"} foregroundStyle={"secondaryLabel"} lineLimit={2}>
            {commitMessage}
          </Text>
        ) : null}
        {deployment.url ? (
          <Text font={"caption2"} foregroundStyle={"tertiaryLabel"} lineLimit={1}>
            {deployment.url}
          </Text>
        ) : null}
      </VStack>
    </Button>
  )
}
