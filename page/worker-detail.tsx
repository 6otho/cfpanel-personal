import { ProjectAction, WorkerDeployments, WorkerTriggers } from "./worker-triggers"
import {
  Button,
  Editor,
  HStack,
  Picker,
  List,
  Navigation,
  NavigationStack,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  useEffect,
  useMemo,
  useObservable,
  Image,
} from "scripting"
import { api, BindingOption, PagesDeployment, PagesDeploymentConfig, PagesProjectDetail, WorkerInfo, WorkerMetadata } from "../util/api"
import { pagesBlue, yellow } from "../util/const"
import { View as AnalyticsView } from "./worker-analytics"
import { View as PagesDeployView } from "./pages-deploy"
import { View as CustomDomainsView } from "./custom-domains"

type DetailData = WorkerInfo | PagesProjectDetail

export function View({ worker, onSaved }: { worker: WorkerInfo; onSaved?: () => Promise<void> }) {
  const dismiss = Navigation.useDismiss()
  return (
    <NavigationStack>
      <StackView
        worker={worker}
        onSaved={onSaved}
        navigationTitle={worker.id}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
        }}
      />
    </NavigationStack>
  )
}

function StackView({ worker, onSaved }: { worker: WorkerInfo; onSaved?: () => Promise<void> }) {
  const currentWorker = useObservable<WorkerInfo>(worker)
  const data = useObservable<DetailData | null>(worker)
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)
  const codeLoading = useObservable<boolean>(false)
  const configLoading = useObservable<boolean>(false)
  const renameLoading = useObservable<boolean>(false)
  const cancelled = useObservable<boolean>(false)

  async function fetchData(): Promise<void> {
    try {
      loading.setValue(true)
      error.setValue(null)
      const detail: DetailData = currentWorker.value.itemType === "pages"
        ? await api.getPagesProjectDetail(currentWorker.value.id)
        : { ...(await api.getWorkerDetail(currentWorker.value.id)), itemType: currentWorker.value.itemType }
      if (!cancelled.value) data.setValue(detail)
    } catch (e: unknown) {
      if (!cancelled.value) {
        error.setValue(e instanceof Error ? e.message : "获取 Worker 详情失败")
      }
    } finally {
      if (!cancelled.value) loading.setValue(false)
    }
  }

  async function openNameEditor(): Promise<void> {
    if (!data.value) return
    const detail = data.value
    Navigation.present(
      <NameEditor
        itemType={detail.itemType}
        initialName={detail.id}
        onSave={async (nextName: string): Promise<void> => {
          renameLoading.setValue(true)
          try {
            if (detail.itemType === "pages") {
              const updated = await api.renamePagesProject(detail.id, nextName)
              currentWorker.setValue({ id: updated.id, itemType: "pages" })
              data.setValue(updated)
              if (onSaved) await onSaved()
              await Dialog.alert({ message: `Pages 项目已重命名为 ${updated.id}` })
            } else {
              await api.renameWorker(detail.id, nextName)
              currentWorker.setValue({ id: nextName, itemType: "worker" })
              await fetchData()
              if (onSaved) await onSaved()
              await Dialog.alert({ message: `Worker 已重命名为 ${nextName}` })
            }
          } finally {
            renameLoading.setValue(false)
          }
        }}
      />
    )
  }

  useEffect(() => {
    cancelled.setValue(false)
    fetchData()
    return () => {
      cancelled.setValue(true)
    }
  }, [])

  if (!data.value) {
    return (
      <VStack padding={20}>
        <Text>暂无数据</Text>
      </VStack>
    )
  }

  const detail = data.value
  const isPages = detail.itemType === "pages"

  async function openViewer(): Promise<void> {
    if (isPages) {
      await Dialog.alert({ message: "Pages 项目不支持通过 Workers 脚本接口查看源码" })
      return
    }
    try {
      codeLoading.setValue(true)
      const content = await api.getWorkerCode(detail.id)
      Navigation.present(<CodeViewer code={content} title={detail.id} scriptName={detail.id} />)
    } catch (e: unknown) {
      Dialog.alert({ message: e instanceof Error ? e.message : "获取代码失败" })
    } finally {
      codeLoading.setValue(false)
    }
  }

  async function openEditor(): Promise<void> {
    if (isPages) {
      await Dialog.alert({ message: "Pages 项目不支持通过 Workers 脚本接口编辑源码" })
      return
    }
    try {
      codeLoading.setValue(true)
      const content = await api.getWorkerCode(detail.id)
      Navigation.present(
        <CodeEditor
          initialCode={content}
          title={detail.id}
          scriptName={detail.id}
          onSave={async (newContent: string): Promise<void> => {
            await api.updateWorkerCode(detail.id, newContent)
            await Dialog.alert({ message: "代码已保存" })
            await fetchData()
          }}
        />
      )
    } catch (e: unknown) {
      Dialog.alert({ message: e instanceof Error ? e.message : "操作失败" })
    } finally {
      codeLoading.setValue(false)
    }
  }

  async function openStructuredBindingsEditor(): Promise<void> {
    try {
      configLoading.setValue(true)
      if (isPages) {
        const pageDetail = await api.getPagesProjectDetail(detail.id)
        Navigation.present(
          <PagesBindingsEditor
            projectName={detail.id}
            initialConfigs={pageDetail.deployment_configs || {}}
            onSaved={async (updatedProject?: PagesProjectDetail) => {
              if (updatedProject) {
                data.setValue(updatedProject)
              }
              await fetchData()
            }}
            onOpenAdvanced={() => openAdvancedBindingsEditor()}
          />
        )
      } else {
        const metadata = await api.getWorkerMetadata(detail.id)
        Navigation.present(
          <WorkerBindingsEditor
            scriptName={detail.id}
            initialMetadata={metadata}
            onSaved={fetchData}
            onOpenAdvanced={() => openAdvancedBindingsEditor()}
          />
        )
      }
    } catch (e: unknown) {
      Dialog.alert({ message: e instanceof Error ? e.message : "读取绑定配置失败" })
    } finally {
      configLoading.setValue(false)
    }
  }

  async function openAdvancedBindingsEditor(): Promise<void> {
    try {
      configLoading.setValue(true)
      if (isPages) {
        const pageDetail = await api.getPagesProjectDetail(detail.id)
        const deploymentConfigs: { preview?: PagesDeploymentConfig; production?: PagesDeploymentConfig } =
          pageDetail.deployment_configs || {}
        Navigation.present(
          <JsonConfigEditor
            title={`${detail.id} 配置`}
            initialObject={deploymentConfigs}
            helperText={"编辑 Pages 的 deployment_configs。可修改 preview / production 下的 env_vars、kv_namespaces、d1_databases、r2_buckets、services 等字段。"}
            onSave={async (nextValue: Record<string, unknown>): Promise<void> => {
              const nextConfigsRaw = nextValue as { preview?: PagesDeploymentConfig; production?: PagesDeploymentConfig }
              const nextConfigs = {
                preview: sanitizePagesConfig(cloneConfig(nextConfigsRaw.preview)),
                production: sanitizePagesConfig(cloneConfig(nextConfigsRaw.production)),
              }
              const changes = getPagesConfigChangeSet(deploymentConfigs, nextConfigs)
              const updatedProject = await api.updatePagesProjectDeploymentConfigs(detail.id, nextConfigs)
              if (changes.productionChanged) {
                try {
                  const redeploy = await retryLatestProductionDeployment(detail.id, updatedProject.production_branch)
                  if (redeploy) {
                    await Dialog.alert({
                      message: `Pages 配置已保存，并已触发重新部署${redeploy.id ? `（${redeploy.id.substring(0, 8)}...）` : ""}`,
                    })
                  } else {
                    await Dialog.alert({
                      title: "Pages 配置已保存",
                      message: "当前项目还没有可重试的生产部署记录，请手动重新上传一次生产部署以应用最新配置。",
                    })
                  }
                } catch (error: unknown) {
                  await Dialog.alert({
                    title: "Pages 配置已保存",
                    message: `已保存配置，但自动重新部署失败：${error instanceof Error ? error.message : "未知错误"}`,
                  })
                }
              } else if (changes.previewChanged) {
                await Dialog.alert({
                  title: "Pages Preview 配置已保存",
                  message: "检测到仅 Preview 配置发生变化。为避免误触发生产部署，本次不会自动重新部署；新的 Preview 配置会在下次预览部署时生效。",
                })
              } else {
                await Dialog.alert({ message: "Pages 配置已保存" })
              }
              data.setValue(updatedProject)
              await fetchData()
            }}
          />
        )
      } else {
        const metadata = await api.getWorkerMetadata(detail.id)
        Navigation.present(
          <JsonConfigEditor
            title={`${detail.id} 绑定与参数`}
            initialObject={metadata}
            helperText={"编辑 Worker metadata。常见字段包括 bindings、compatibility_date、compatibility_flags、usage_model、placement、limits。保存时会保留现有源码，仅更新绑定与参数。"}
            onSave={async (nextValue: Record<string, unknown>): Promise<void> => {
              await api.updateWorkerMetadata(detail.id, nextValue as WorkerMetadata)
              await Dialog.alert({ message: "Worker 绑定与参数已保存" })
              await fetchData()
            }}
          />
        )
      }
    } catch (e: unknown) {
      Dialog.alert({ message: e instanceof Error ? e.message : "读取绑定配置失败" })
    } finally {
      configLoading.setValue(false)
    }
  }

  return (
    <List>
      {loading.value ? <Section><ProgressView /><Text>正在读取详细配置…</Text></Section> : null}
      {error.value ? <Section><Text foregroundStyle={"red"}>{error.value}</Text><Button title={"重试"} action={fetchData} /></Section> : null}
      <Section title={"基本信息"}>
        <HStack>
          <Text>项目名称</Text>
          <Spacer />
          <Text foregroundStyle={"secondaryLabel"}>{detail.id}</Text>
        </HStack>
        <Button
          action={openNameEditor}
          buttonStyle={"plain"}
          disabled={renameLoading.value}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image systemName={"pencil"} foregroundStyle={yellow} />
            <Text>{isPages ? "编辑 Pages 名称" : "编辑 Worker 名称"}</Text>
            <Spacer />
            {renameLoading.value ? <ProgressView /> : <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />}
          </HStack>
        </Button>
        <HStack>
          <Text>项目类型</Text>
          <Spacer />
          <HStack spacing={4}>
            <Image
              systemName={isPages ? "doc.richtext" : "bolt.fill"}
              foregroundStyle={isPages ? pagesBlue : yellow}
              font={"caption"}
            />
            <Text foregroundStyle={isPages ? pagesBlue : yellow}>
              {isPages ? "Pages" : "Worker"}
            </Text>
          </HStack>
        </HStack>
        {detail.subdomain ? (
          <HStack>
            <Text>子域名</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"}>{detail.subdomain}</Text>
          </HStack>
        ) : null}
        {detail.production_branch ? (
          <HStack>
            <Text>生产分支</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"}>{detail.production_branch}</Text>
          </HStack>
        ) : null}
        {detail.preview_script_name ? (
          <HStack>
            <Text>预览脚本</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"} font={"caption"}>
              {detail.preview_script_name}
            </Text>
          </HStack>
        ) : null}
        {detail.production_script_name ? (
          <HStack>
            <Text>生产脚本</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"} font={"caption"}>
              {detail.production_script_name}
            </Text>
          </HStack>
        ) : null}
        {detail.etag ? (
          <HStack>
            <Text>版本标识</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"} font={"caption"}>
              {detail.etag.substring(0, 8)}...
            </Text>
          </HStack>
        ) : null}
        {detail.created_on ? (
          <HStack>
            <Text>创建时间</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"}>
              {new Date(detail.created_on).toLocaleString("zh-CN")}
            </Text>
          </HStack>
        ) : null}
        {detail.modified_on ? (
          <HStack>
            <Text>修改时间</Text>
            <Spacer />
            <Text foregroundStyle={"secondaryLabel"}>
              {new Date(detail.modified_on).toLocaleString("zh-CN")}
            </Text>
          </HStack>
        ) : null}
      </Section>

      {detail.usage_model || detail.uses_functions !== undefined ? (
        <Section title={"配置信息"}>
          {detail.usage_model ? (
            <HStack>
              <Text>使用模式</Text>
              <Spacer />
              <Text foregroundStyle={"secondaryLabel"}>{detail.usage_model}</Text>
            </HStack>
          ) : null}
          {detail.uses_functions !== undefined ? (
            <HStack>
              <Text>Functions</Text>
              <Spacer />
              <Text foregroundStyle={detail.uses_functions ? "green" : "secondaryLabel"}>
                {detail.uses_functions ? "已启用" : "未启用"}
              </Text>
            </HStack>
          ) : null}
        </Section>
      ) : null}

      {detail.handlers && detail.handlers.length > 0 ? (
        <Section title={"处理器"}>
          {detail.handlers.map((handler: string, index: number) => (
            <HStack key={index}>
              <Text>{handler}</Text>
            </HStack>
          ))}
        </Section>
      ) : null}

      <Section title={"绑定与参数"}>
        <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
          {isPages
            ? "支持用结构化表单编辑 Pages 的 preview / production 配置，也保留高级 JSON 编辑入口。"
            : "支持用结构化表单编辑 Worker 的 KV、Vars、R2、D1、Services 和通用参数，也保留高级 JSON 编辑入口。"}
        </Text>
        <Button
          action={openStructuredBindingsEditor}
          buttonStyle={"plain"}
          disabled={configLoading.value}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image systemName={"slider.horizontal.3"} foregroundStyle={yellow} />
            <Text>{isPages ? "结构化编辑 Pages 配置" : "结构化编辑 Worker 绑定"}</Text>
            <Spacer />
            {configLoading.value ? <ProgressView /> : <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />}
          </HStack>
        </Button>
        <Button
          action={openAdvancedBindingsEditor}
          buttonStyle={"plain"}
          disabled={configLoading.value}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image systemName={"curlybraces"} foregroundStyle={"secondaryLabel"} />
            <Text>{isPages ? "高级 JSON 编辑" : "高级 JSON 编辑"}</Text>
            <Spacer />
            {configLoading.value ? <ProgressView /> : <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />}
          </HStack>
        </Button>
      </Section>

      <Section title={"域名"}>
        <Button
          action={() => Navigation.present(<CustomDomainsView name={detail.id} isPages={isPages} />)}
          buttonStyle={"plain"}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image systemName={"globe"} foregroundStyle={yellow} />
            <Text>自定义域名</Text>
            <Spacer />
            <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
          </HStack>
        </Button>
      </Section>

      {!isPages ? (
        <Section title={"触发事件"}>
          <ProjectAction navigation title={"Cron 定时触发器"} systemImage={"clock"} action={() => Navigation.present(<WorkerTriggers name={detail.id} />)} />
        </Section>
      ) : null}
      <Section title={"分析与部署"}>
        {!isPages ? (
          <ProjectAction navigation title={"部署信息"} systemImage={"clock.arrow.circlepath"} action={() => Navigation.present(<WorkerDeployments name={detail.id} />)} />
        ) : null}
        <Button
          action={() => Navigation.present(<AnalyticsView scriptName={detail.id} isPages={isPages} />)}
          buttonStyle={"plain"}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image systemName={"chart.xyaxis.line"} foregroundStyle={yellow} />
            <Text>请求面板</Text>
            <Spacer />
            <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
          </HStack>
        </Button>
        {isPages ? (
          <Button
            action={() => Navigation.present(<PagesDeployView projectName={detail.id} />)}
            buttonStyle={"plain"}
          >
            <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
              <Image systemName={"arrow.up.doc.fill"} foregroundStyle={yellow} />
              <Text>部署管理</Text>
              <Spacer />
              <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
            </HStack>
          </Button>
        ) : null}
      </Section>

      <Section title={"代码管理"}>
        {isPages ? (
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            Pages 项目的源码不通过 Workers Scripts 接口提供，当前仅显示项目信息。
          </Text>
        ) : null}
        <Button
          action={openViewer}
          buttonStyle={"plain"}
          disabled={codeLoading.value || isPages}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image
              systemName={isPages ? "eye.slash" : "eye"}
              foregroundStyle={isPages ? "secondaryLabel" : yellow}
            />
            <Text>{isPages ? "Pages 不支持查看源码" : "查看代码"}</Text>
            <Spacer />
            {codeLoading.value ? <ProgressView /> : <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />}
          </HStack>
        </Button>
        <Button
          action={openEditor}
          buttonStyle={"plain"}
          disabled={codeLoading.value || isPages}
        >
          <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
            <Image
              systemName={isPages ? "pencil.slash" : "pencil"}
              foregroundStyle={isPages ? "secondaryLabel" : yellow}
            />
            <Text>{isPages ? "Pages 不支持编辑源码" : "编辑代码"}</Text>
            <Spacer />
            {codeLoading.value ? <ProgressView /> : <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />}
          </HStack>
        </Button>
      </Section>
    </List>
  )
}

function validateProjectName(name: string): string | null {
  if (!name) return "请输入名称"
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name)) {
    return "名称只能包含小写字母、数字和连字符，且必须以字母或数字开头和结尾"
  }
  return null
}

function NameEditor({
  itemType,
  initialName,
  onSave,
}: {
  itemType: "worker" | "pages"
  initialName: string
  onSave: (nextName: string) => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const saving = useObservable<boolean>(false)
  const name = useObservable<string>(initialName)

  async function handleSave(): Promise<void> {
    const nextName = name.value.trim()
    const validationError = validateProjectName(nextName)
    if (validationError) {
      await Dialog.alert({ message: validationError })
      return
    }

    if (nextName === initialName) {
      await Dialog.alert({ message: "名称没有变化" })
      return
    }

    if (itemType === "worker") {
      const confirmed = await Dialog.confirm({
        title: "重命名 Worker 风险提示",
        message: `此操作不会直接修改原名称，而是会创建新 Worker「${nextName}」，尝试迁移代码、绑定、脚本设置、Cron、Routes 和自定义域名，确认成功后再删除旧 Worker「${initialName}」。\n\n风险说明：\n1. 如果新名称已存在，操作会失败\n2. 如果检测到 Secrets，系统会阻止自动改名\n3. 如果迁移 Routes 或自定义域名时失败，可能出现新旧 Worker 同时存在，需要手动检查 Cloudflare 配置\n\n请确认你已了解以上风险。`,
        cancelLabel: "取消",
        confirmLabel: "继续改名",
      })
      if (!confirmed) return

      const finalConfirmed = await Dialog.confirm({
        title: "最后确认",
        message: `请再次确认：将把 Worker「${initialName}」迁移并重命名为「${nextName}」。只有在新 Worker 创建和迁移成功后，旧 Worker 才会被删除。`,
        cancelLabel: "返回",
        confirmLabel: "确认执行",
      })
      if (!finalConfirmed) return
    }

    try {
      saving.setValue(true)
      await onSave(nextName)
      dismiss()
    } catch (e: unknown) {
      await Dialog.alert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "名称更新失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={itemType === "pages" ? "编辑 Pages 名称" : "编辑 Worker 名称"}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [
            saving.value ? (
              <ProgressView />
            ) : (
              <Button title={"保存"} action={handleSave} />
            ),
          ],
        }}
      >
        <Section
          header={<Text font={"headline"}>名称</Text>}
          footer={
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              {itemType === "pages"
                ? "Pages 名称会直接提交到 Cloudflare 项目配置。"
                : "Worker 改名会复制代码和绑定到新名称，再删除旧 Worker。"}
            </Text>
          }
        >
          <TextField
            title={itemType === "pages" ? "Pages 名称" : "Worker 名称"}
            value={name}
            prompt={"例如: my-project"}
          />
        </Section>
      </List>
    </NavigationStack>
  )
}

function CodeViewer({ code, title, scriptName }: { code: string; title: string; scriptName: string }) {
  const dismiss = Navigation.useDismiss()
  const controller = useMemo(() => {
    return new EditorController({
      content: code,
      ext: guessEditorExt(scriptName),
      readOnly: true,
    })
  }, [])

  useEffect(() => {
    return () => {
      controller.dispose()
    }
  }, [controller])

  return (
    <NavigationStack>
      <Editor
        controller={controller}
        scriptName={title}
        showAccessoryView={true}
        toolbar={{
          topBarLeading: [
            <Button title={"关闭"} systemImage={"xmark"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button
              title={"复制"}
              systemImage={"doc.on.doc"}
              action={() => {
                Pasteboard.setString(code)
                Dialog.alert({ message: "代码已复制到剪贴板" })
              }}
            />,
          ],
        }}
      />
    </NavigationStack>
  )
}

interface CodeEditorProps {
  initialCode: string
  title: string
  scriptName: string
  onSave: (code: string) => Promise<void>
}

function CodeEditor({ initialCode, title, scriptName, onSave }: CodeEditorProps) {
  const dismiss = Navigation.useDismiss()
  const saving = useObservable<boolean>(false)
  const currentCode = useObservable<string>(initialCode)
  const hasChanges = useObservable<boolean>(false)
  const controller = useMemo(() => {
    const nextController = new EditorController({
      content: initialCode,
      ext: guessEditorExt(scriptName),
      readOnly: false,
    })
    nextController.onContentChanged = (content: string) => {
      currentCode.setValue(content)
      hasChanges.setValue(content !== initialCode)
    }
    return nextController
  }, [])

  useEffect(() => {
    return () => {
      controller.dispose()
    }
  }, [controller])

  async function handleSave(): Promise<void> {
    const fullCode = currentCode.value
    if (fullCode === initialCode) {
      Dialog.alert({ message: "没有修改" })
      return
    }

    try {
      saving.setValue(true)
      await onSave(fullCode)
      dismiss()
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "保存失败"
      if (
        errorMessage.toLowerCase().includes("auth") ||
        errorMessage.toLowerCase().includes("401") ||
        errorMessage.toLowerCase().includes("403")
      ) {
        Dialog.alert({
          title: "认证失败",
          message: `${errorMessage}\n\n可能的原因：\n1. Token 已过期\n2. Token 权限不足（需要 Workers Scripts:Edit 权限）\n3. 账号信息需要更新\n\n请前往设置页面检查账号配置。`,
        })
      } else {
        Dialog.alert({ title: "保存失败", message: errorMessage })
      }
    } finally {
      saving.setValue(false)
    }
  }

  async function handleDismiss(): Promise<void> {
    if (currentCode.value !== initialCode) {
      const confirmed = await Dialog.confirm({
        title: "放弃更改",
        message: "代码已修改但未保存，确定要放弃更改吗？",
        cancelLabel: "取消",
        confirmLabel: "放弃",
      })
      if (!confirmed) return
    }
    dismiss()
  }

  return (
    <NavigationStack>
      <EditorScreen
        title={title}
        controller={controller}
        currentCode={currentCode}
        initialCode={initialCode}
        saving={saving.value}
        hasChanges={hasChanges.value}
        setHasChanges={(value: boolean) => hasChanges.setValue(value)}
        onCancel={handleDismiss}
        onSave={handleSave}
      />
    </NavigationStack>
  )
}

function EditorScreen({
  title,
  controller,
  currentCode,
  initialCode,
  saving,
  hasChanges,
  setHasChanges,
  onCancel,
  onSave,
}: {
  title: string
  controller: EditorController
  currentCode: { value: string; setValue: (value: string) => void }
  initialCode: string
  saving: boolean
  hasChanges: boolean
  setHasChanges: (value: boolean) => void
  onCancel: () => Promise<void>
  onSave: () => Promise<void>
}) {
  return (
    <Editor
      controller={controller}
      scriptName={title}
      showAccessoryView={true}
      navigationTitle={title}
      toolbar={{
        topBarLeading: [
          <Button title={"取消"} action={onCancel} />,
          <Button
            title={"复制"}
            systemImage={"doc.on.doc"}
            action={() => {
              Pasteboard.setString(currentCode.value)
              Dialog.alert({ message: "完整代码已复制到剪贴板" })
            }}
          />,
        ],
        topBarTrailing: [
          <Button
            title={"恢复"}
            systemImage={"arrow.counterclockwise"}
            action={() => {
              controller.content = initialCode
              currentCode.setValue(initialCode)
              setHasChanges(false)
              Dialog.alert({ message: "已恢复到原始代码" })
            }}
          />,
          saving ? (
            <ProgressView />
          ) : (
            <Button title={"保存"} action={onSave} disabled={!hasChanges} />
          ),
        ],
      }}
    />
  )
}

function JsonConfigEditor({
  title,
  initialObject,
  helperText,
  onSave,
}: {
  title: string
  initialObject: Record<string, unknown>
  helperText: string
  onSave: (value: Record<string, unknown>) => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const saving = useObservable<boolean>(false)
  const initialJson = JSON.stringify(initialObject || {}, null, 2)
  const currentJson = useObservable<string>(initialJson)
  const hasChanges = useObservable<boolean>(false)

  const controller = useMemo(() => {
    const nextController = new EditorController({
      content: initialJson,
      ext: "json",
      readOnly: false,
    })
    nextController.onContentChanged = (content: string) => {
      currentJson.setValue(content)
      hasChanges.setValue(content !== initialJson)
    }
    return nextController
  }, [])

  useEffect(() => {
    return () => {
      controller.dispose()
    }
  }, [controller])

  async function handleSave(): Promise<void> {
    try {
      const parsed = parseJsonEditorValue(currentJson.value)
      if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
        throw new Error("JSON 根节点必须是对象，例如 { \"bindings\": [] }")
      }
      saving.setValue(true)
      await onSave(parsed as Record<string, unknown>)
      dismiss()
    } catch (e: unknown) {
      Dialog.alert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "JSON 格式错误或保存失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  async function handleDismiss(): Promise<void> {
    if (hasChanges.value) {
      const confirmed = await Dialog.confirm({
        title: "放弃更改",
        message: "绑定与参数已修改但未保存，确定要退出吗？",
        cancelLabel: "取消",
        confirmLabel: "放弃",
      })
      if (!confirmed) return
    }
    dismiss()
  }

  return (
    <NavigationStack>
      <Editor
        controller={controller}
        scriptName={title}
        showAccessoryView={true}
        navigationTitle={title}
        toolbar={{
          topBarLeading: [
            <Button title={"取消"} action={handleDismiss} />,
            <Button
              title={"说明"}
              systemImage={"info.circle"}
              action={() => {
                Dialog.alert({
                  title: `${title} 说明`,
                  message: helperText,
                })
              }}
            />,
          ],
          topBarTrailing: [
            saving.value ? (
              <ProgressView />
            ) : (
              <Button title={"保存"} action={handleSave} disabled={!hasChanges.value} />
            ),
          ],
        }}
      />
    </NavigationStack>
  )
}

type WorkerBindingKind = "kv_namespace" | "plain_text" | "json" | "r2_bucket" | "d1" | "service"

interface WorkerBindingItem {
  type: WorkerBindingKind
  name: string
  namespace_id?: string
  text?: string
  json?: string
  bucket_name?: string
  database_id?: string
  service?: string
  environment?: string
}

interface PagesBindingItem {
  binding: string
  value: string
}

function WorkerBindingsEditor({
  scriptName,
  initialMetadata,
  onSaved,
  onOpenAdvanced,
}: {
  scriptName: string
  initialMetadata: WorkerMetadata
  onSaved: () => Promise<void>
  onOpenAdvanced: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const saving = useObservable<boolean>(false)
  const compatibilityDate = useObservable<string>(stringValue(initialMetadata.compatibility_date))
  const compatibilityFlags = useObservable<string>((Array.isArray(initialMetadata.compatibility_flags) ? initialMetadata.compatibility_flags : []).join("\n"))
  const usageModel = useObservable<string>(stringValue(initialMetadata.usage_model) || "standard")
  const logpush = useObservable<boolean>(Boolean(initialMetadata.logpush))
  const bindings = useObservable<WorkerBindingItem[]>(normalizeWorkerBindings(initialMetadata.bindings))
  const unsupportedBindings = useMemo(() => getUnsupportedWorkerBindings(initialMetadata.bindings), [])
  const initialPlacement = useMemo(() => extractPlacementState(initialMetadata.placement), [])
  const placementMode = useObservable<string>(initialPlacement.mode)
  const placementValue = useObservable<string>(initialPlacement.value)
  const cpuMs = useObservable<string>(extractCpuMs(initialMetadata.limits))

  async function handleSave(): Promise<void> {
    const invalidJsonItem = bindings.value.find((item: WorkerBindingItem) => item.type === "json" && item.json && !isJsonString(item.json))
    if (invalidJsonItem) {
      await Dialog.alert({ message: `绑定 ${invalidJsonItem.name || "(未命名)"} 的 JSON 值格式不正确` })
      return
    }

    const duplicateWorkerBindingNames = findDuplicateNames([
      ...bindings.value.map((item: WorkerBindingItem) => item.name),
      ...unsupportedBindings.map((item: Record<string, unknown>) => stringValue(item.name)),
    ])
    if (duplicateWorkerBindingNames.length > 0) {
      await Dialog.alert({ message: `存在重复的 Worker 绑定名称：${duplicateWorkerBindingNames.join("、")}` })
      return
    }

    const cpuMsError = validateCpuMs(cpuMs.value)
    if (cpuMsError) {
      await Dialog.alert({ message: cpuMsError })
      return
    }

    const placementError = validatePlacement(placementMode.value, placementValue.value)
    if (placementError) {
      await Dialog.alert({ message: placementError })
      return
    }

    try {
      saving.setValue(true)
      const nextMetadata: WorkerMetadata = {
        ...initialMetadata,
        bindings: [...buildWorkerBindings(bindings.value), ...unsupportedBindings],
      }

      const nextCompatibilityDate = compatibilityDate.value.trim()
      if (nextCompatibilityDate) nextMetadata.compatibility_date = nextCompatibilityDate
      else delete nextMetadata.compatibility_date

      const flags = splitLines(compatibilityFlags.value)
      if (flags.length > 0) nextMetadata.compatibility_flags = flags
      else delete nextMetadata.compatibility_flags

      const nextUsageModel = usageModel.value.trim()
      if (nextUsageModel && nextUsageModel !== "standard") nextMetadata.usage_model = nextUsageModel
      else delete nextMetadata.usage_model

      if (logpush.value) nextMetadata.logpush = true
      else delete nextMetadata.logpush

      const nextPlacement = buildPlacement(placementMode.value, placementValue.value)
      if (nextPlacement) nextMetadata.placement = nextPlacement
      else delete nextMetadata.placement

      const nextLimits = buildWorkerLimits(initialMetadata.limits, cpuMs.value)
      if (nextLimits) nextMetadata.limits = nextLimits
      else delete nextMetadata.limits

      await api.updateWorkerMetadata(scriptName, nextMetadata)
      await Dialog.alert({ message: "Worker 绑定与参数已保存" })
      await onSaved()
      dismiss()
    } catch (e: unknown) {
      await Dialog.alert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "保存 Worker 绑定失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={`${scriptName} 绑定`}
        toolbar={{
          topBarLeading: [<Button title={"取消"} action={dismiss} />],
          topBarTrailing: [
            saving.value ? <ProgressView /> : <Button title={"保存"} action={handleSave} />,
          ],
        }}
      >
        <Section title={"常用参数"}>
          <TextField title={"Compatibility Date"} value={compatibilityDate} prompt={"例如: 2026-04-01"} />
          <Picker title={"Usage Model"} value={usageModel}>
            <Text tag={"standard"}>standard</Text>
            <Text tag={"bundled"}>bundled</Text>
            <Text tag={"unbound"}>unbound</Text>
          </Picker>
          <Picker title={"Placement"} value={placementMode}>
            <Text tag={"off"}>默认</Text>
            <Text tag={"smart"}>smart</Text>
            <Text tag={"region"}>region</Text>
            <Text tag={"host"}>host</Text>
            <Text tag={"hostname"}>hostname</Text>
          </Picker>
          {placementMode.value !== "off" && placementMode.value !== "smart" ? (
            <TextField
              title={`Placement ${placementMode.value}`}
              value={placementValue}
              prompt={placementPrompt(placementMode.value)}
            />
          ) : null}
          <TextField title={"CPU 限制(ms)"} value={cpuMs} prompt={"留空表示不设置"} />
          <Toggle title={"启用 Logpush"} value={logpush} />
        </Section>

        <Section title={"Compatibility Flags"}>
          <TextField title={"Flags"} value={compatibilityFlags} axis={"vertical"} prompt={"nodejs_compat"} />
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>每行一个 flag</Text>
        </Section>

        <Section title={"绑定列表"}>
          {bindings.value.map((item: WorkerBindingItem, index: number) => (
            <HStack key={`${item.type}-${index}-${item.name}`} padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }}>
              <Button
                action={() => {
                  Navigation.present(
                    <WorkerBindingItemEditor
                      title={item.name || `绑定 ${index + 1}`}
                      initialItem={item}
                      onSave={(nextItem: WorkerBindingItem) => {
                        const nextBindings = bindings.value.slice()
                        nextBindings[index] = nextItem
                        bindings.setValue(nextBindings)
                      }}
                    />
                  )
                }}
                buttonStyle={"plain"}
              >
                <HStack frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                  <VStack alignment={"leading"} spacing={2}>
                    <Text>{item.name || "未命名绑定"}</Text>
                    <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{describeWorkerBinding(item)}</Text>
                  </VStack>
                  <Spacer />
                  <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                </HStack>
              </Button>
              <Button
                title={"删除"}
                foregroundStyle={"red"}
                action={() => {
                  const nextBindings = bindings.value.filter((_: WorkerBindingItem, currentIndex: number) => currentIndex !== index)
                  bindings.setValue(nextBindings)
                }}
              />
            </HStack>
          ))}
          {unsupportedBindings.length > 0 ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              另有 {unsupportedBindings.length} 个未结构化展示的绑定会在保存时原样保留，如需修改请使用高级 JSON 编辑。
            </Text>
          ) : null}
          <Button
            action={() => {
              Navigation.present(
                <WorkerBindingItemEditor
                  title={"新增绑定"}
                  initialItem={{ type: "kv_namespace", name: "" }}
                  onSave={(nextItem: WorkerBindingItem) => {
                    bindings.setValue([...bindings.value, nextItem])
                  }}
                />
              )
            }}
            buttonStyle={"plain"}
          >
            <HStack padding={{ vertical: 6 }}>
              <Image systemName={"plus.circle.fill"} foregroundStyle={yellow} />
              <Text>新增绑定</Text>
            </HStack>
          </Button>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>支持 KV、纯文本变量、JSON 变量、R2、D1、Services</Text>
        </Section>

        <Section title={"高级"}>
          <Button action={onOpenAdvanced} buttonStyle={"plain"}>
            <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
              <Image systemName={"curlybraces"} foregroundStyle={"secondaryLabel"} />
              <Text>打开 JSON 编辑器</Text>
              <Spacer />
              <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
            </HStack>
          </Button>
        </Section>
      </List>
    </NavigationStack>
  )
}

function WorkerBindingItemEditor({
  title,
  initialItem,
  onSave,
}: {
  title: string
  initialItem: WorkerBindingItem
  onSave: (item: WorkerBindingItem) => void
}) {
  const dismiss = Navigation.useDismiss()
  const loadingOptions = useObservable<boolean>(false)
  const type = useObservable<string>(initialItem.type)
  const name = useObservable<string>(initialItem.name || "")
  const namespaceId = useObservable<string>(initialItem.namespace_id || "")
  const textValue = useObservable<string>(initialItem.text || "")
  const jsonValue = useObservable<string>(initialItem.json || "")
  const bucketName = useObservable<string>(initialItem.bucket_name || "")
  const databaseId = useObservable<string>(initialItem.database_id || "")
  const serviceName = useObservable<string>(initialItem.service || "")
  const environment = useObservable<string>(initialItem.environment || "")

  async function handleSave(): Promise<void> {
    if (!name.value.trim()) {
      await Dialog.alert({ message: "请输入绑定名称" })
      return
    }

    const nextItem: WorkerBindingItem = {
      type: type.value as WorkerBindingKind,
      name: name.value.trim(),
    }

    if (type.value === "kv_namespace") {
      if (!namespaceId.value.trim()) {
        await Dialog.alert({ message: "请输入 KV Namespace ID" })
        return
      }
      nextItem.namespace_id = namespaceId.value.trim()
    }

    if (type.value === "plain_text") {
      nextItem.text = textValue.value
    }

    if (type.value === "json") {
      if (jsonValue.value.trim() && !isJsonString(jsonValue.value)) {
        await Dialog.alert({ message: "JSON 变量的值不是合法 JSON" })
        return
      }
      nextItem.json = jsonValue.value
    }

    if (type.value === "r2_bucket") {
      if (!bucketName.value.trim()) {
        await Dialog.alert({ message: "请输入 R2 Bucket 名称" })
        return
      }
      nextItem.bucket_name = bucketName.value.trim()
    }

    if (type.value === "d1") {
      if (!databaseId.value.trim()) {
        await Dialog.alert({ message: "请输入 D1 Database ID" })
        return
      }
      nextItem.database_id = databaseId.value.trim()
    }

    if (type.value === "service") {
      if (!serviceName.value.trim()) {
        await Dialog.alert({ message: "请输入 Service 名称" })
        return
      }
      nextItem.service = serviceName.value.trim()
      if (environment.value.trim()) nextItem.environment = environment.value.trim()
    }

    onSave(nextItem)
    dismiss()
  }

  async function chooseExistingOption(): Promise<void> {
    try {
      loadingOptions.setValue(true)
      const { options, title: pickerTitle } = await loadBindingOptions(type.value as WorkerBindingKind)
      if (options.length === 0) {
        await Dialog.alert({ message: "当前账号下没有可用选项，请手动填写" })
        return
      }

      Navigation.present(
        <BindingOptionPicker
          title={pickerTitle}
          options={options}
          onSelect={(selected: BindingOption) => {
            if (type.value === "kv_namespace") namespaceId.setValue(selected.value)
            if (type.value === "r2_bucket") bucketName.setValue(selected.value)
            if (type.value === "d1") databaseId.setValue(selected.value)
            if (type.value === "service") serviceName.setValue(selected.value)
          }}
        />
      )
    } catch (e: unknown) {
      await Dialog.alert({
        title: "读取现有资源失败",
        message: `${e instanceof Error ? e.message : "无法加载资源列表"}\n\n你仍然可以继续手动填写。`,
      })
    } finally {
      loadingOptions.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={title}
        toolbar={{
          topBarLeading: [<Button title={"取消"} action={dismiss} />],
          topBarTrailing: [<Button title={"保存"} action={handleSave} />],
        }}
      >
        <Section title={"基本信息"}>
          <Picker title={"绑定类型"} value={type}>
            <Text tag={"kv_namespace"}>KV Namespace</Text>
            <Text tag={"plain_text"}>Plain Text Var</Text>
            <Text tag={"json"}>JSON Var</Text>
            <Text tag={"r2_bucket"}>R2 Bucket</Text>
            <Text tag={"d1"}>D1 Database</Text>
            <Text tag={"service"}>Service</Text>
          </Picker>
          <TextField title={"Binding 名称"} value={name} prompt={"例如: CACHE"} />
        </Section>

        {type.value === "kv_namespace" ? (
          <Section title={"KV"}>
            <TextField title={"Namespace ID"} value={namespaceId} prompt={"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} />
            <Button action={chooseExistingOption} buttonStyle={"plain"} disabled={loadingOptions.value}>
              <HStack padding={{ vertical: 4 }}>
                <Image systemName={"list.bullet"} foregroundStyle={yellow} />
                <Text>{loadingOptions.value ? "读取中..." : "从现有 Namespace 选择"}</Text>
              </HStack>
            </Button>
          </Section>
        ) : null}

        {type.value === "plain_text" ? (
          <Section title={"Text Value"}>
            <TextField title={"值"} value={textValue} axis={"vertical"} />
          </Section>
        ) : null}

        {type.value === "json" ? (
          <Section title={"JSON Value"}>
            <TextField title={"JSON"} value={jsonValue} axis={"vertical"} prompt={'{"key":"value"}'} />
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>这里填写 JSON 字符串内容，保存时会自动解析</Text>
          </Section>
        ) : null}

        {type.value === "r2_bucket" ? (
          <Section title={"R2"}>
            <TextField title={"Bucket 名称"} value={bucketName} prompt={"例如: assets-bucket"} />
            <Button action={chooseExistingOption} buttonStyle={"plain"} disabled={loadingOptions.value}>
              <HStack padding={{ vertical: 4 }}>
                <Image systemName={"list.bullet"} foregroundStyle={yellow} />
                <Text>{loadingOptions.value ? "读取中..." : "从现有 Bucket 选择"}</Text>
              </HStack>
            </Button>
          </Section>
        ) : null}

        {type.value === "d1" ? (
          <Section title={"D1"}>
            <TextField title={"Database ID"} value={databaseId} prompt={"xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"} />
            <Button action={chooseExistingOption} buttonStyle={"plain"} disabled={loadingOptions.value}>
              <HStack padding={{ vertical: 4 }}>
                <Image systemName={"list.bullet"} foregroundStyle={yellow} />
                <Text>{loadingOptions.value ? "读取中..." : "从现有 D1 数据库选择"}</Text>
              </HStack>
            </Button>
          </Section>
        ) : null}

        {type.value === "service" ? (
          <Section title={"Service"}>
            <TextField title={"Service 名称"} value={serviceName} prompt={"例如: auth-service"} />
            <TextField title={"Environment"} value={environment} prompt={"可选，例如: production"} />
            <Button action={chooseExistingOption} buttonStyle={"plain"} disabled={loadingOptions.value}>
              <HStack padding={{ vertical: 4 }}>
                <Image systemName={"list.bullet"} foregroundStyle={yellow} />
                <Text>{loadingOptions.value ? "读取中..." : "从现有 Worker Service 选择"}</Text>
              </HStack>
            </Button>
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}

function PagesBindingsEditor({
  projectName,
  initialConfigs,
  onSaved,
  onOpenAdvanced,
}: {
  projectName: string
  initialConfigs: { preview?: PagesDeploymentConfig; production?: PagesDeploymentConfig }
  onSaved: (updatedProject?: PagesProjectDetail) => Promise<void>
  onOpenAdvanced: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const saving = useObservable<boolean>(false)
  const preview = useObservable<PagesDeploymentConfig>(cloneConfig(initialConfigs.preview))
  const production = useObservable<PagesDeploymentConfig>(cloneConfig(initialConfigs.production))

  async function handleSave(): Promise<void> {
    const nextConfigs = {
      preview: sanitizePagesConfig(cloneConfig(preview.value)),
      production: sanitizePagesConfig(cloneConfig(production.value)),
    }
    const previewPlacement = extractPlacementState(nextConfigs.preview.placement)
    const previewPlacementError = validatePlacement(previewPlacement.mode, previewPlacement.value)
    if (previewPlacementError) {
      await Dialog.alert({ message: `[Preview] ${previewPlacementError}` })
      return
    }
    const productionPlacement = extractPlacementState(nextConfigs.production.placement)
    const productionPlacementError = validatePlacement(productionPlacement.mode, productionPlacement.value)
    if (productionPlacementError) {
      await Dialog.alert({ message: `[Production] ${productionPlacementError}` })
      return
    }

    try {
      saving.setValue(true)
      const changes = getPagesConfigChangeSet(initialConfigs, nextConfigs)
      const updatedProject = await api.updatePagesProjectDeploymentConfigs(projectName, nextConfigs)
      if (changes.productionChanged) {
        try {
          const redeploy = await retryLatestProductionDeployment(projectName, updatedProject.production_branch)
          if (redeploy) {
            await Dialog.alert({
              message: `Pages 配置已保存，并已触发重新部署${redeploy.id ? `（${redeploy.id.substring(0, 8)}...）` : ""}`,
            })
          } else {
            await Dialog.alert({
              title: "Pages 配置已保存",
              message: "当前项目还没有可重试的生产部署记录，请手动重新上传一次生产部署以应用最新配置。",
            })
          }
        } catch (error: unknown) {
          await Dialog.alert({
            title: "Pages 配置已保存",
            message: `已保存配置，但自动重新部署失败：${error instanceof Error ? error.message : "未知错误"}`,
          })
        }
      } else if (changes.previewChanged) {
        await Dialog.alert({
          title: "Pages Preview 配置已保存",
          message: "检测到仅 Preview 配置发生变化。为避免误触发生产部署，本次不会自动重新部署；新的 Preview 配置会在下次预览部署时生效。",
        })
      } else {
        await Dialog.alert({ message: "Pages 配置已保存" })
      }
      await onSaved(updatedProject)
      dismiss()
    } catch (e: unknown) {
      await Dialog.alert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "保存 Pages 配置失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={`${projectName} 配置`}
        toolbar={{
          topBarLeading: [<Button title={"取消"} action={dismiss} />],
          topBarTrailing: [saving.value ? <ProgressView /> : <Button title={"保存"} action={handleSave} />],
        }}
      >
        <Section title={"说明"}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            结构化编辑 Pages 的 preview / production 环境变量、KV、D1、R2、Services 和兼容性参数。
          </Text>
        </Section>

        <PagesConfigSection title={"Preview"} config={preview} />
        <PagesConfigSection title={"Production"} config={production} />

        <Section title={"高级"}>
          <Button action={onOpenAdvanced} buttonStyle={"plain"}>
            <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
              <Image systemName={"curlybraces"} foregroundStyle={"secondaryLabel"} />
              <Text>打开 JSON 编辑器</Text>
              <Spacer />
              <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
            </HStack>
          </Button>
        </Section>
      </List>
    </NavigationStack>
  )
}

function PagesConfigSection({
  title,
  config,
}: {
  title: string
  config: { value: PagesDeploymentConfig; setValue: (value: PagesDeploymentConfig) => void }
}) {
  const initialEnvVars = useMemo(
    () => cloneRecord(config.value.env_vars),
    []
  )
  const initialPlacement = useMemo(() => extractPlacementState(config.value.placement), [])
  const placementMode = useObservable<string>(initialPlacement.mode)
  const placementValue = useObservable<string>(initialPlacement.value)
  const compatibilityDate = useObservable<string>(stringValue(config.value.compatibility_date))
  const compatibilityFlags = useObservable<string>((Array.isArray(config.value.compatibility_flags) ? config.value.compatibility_flags : []).join("\n"))
  const usageModel = useObservable<string>(stringValue(config.value.usage_model) || "standard")
  const envVars = useObservable<PagesBindingItem[]>(normalizePagesMap(config.value.env_vars, "env_vars"))
  const kvNamespaces = useObservable<PagesBindingItem[]>(normalizePagesMap(config.value.kv_namespaces, "kv_namespaces"))
  const d1Databases = useObservable<PagesBindingItem[]>(normalizePagesMap(config.value.d1_databases, "d1_databases"))
  const r2Buckets = useObservable<PagesBindingItem[]>(normalizePagesMap(config.value.r2_buckets, "r2_buckets"))
  const services = useObservable<PagesBindingItem[]>(normalizePagesMap(config.value.services, "services"))

  useEffect(() => {
    const nextPlacement = buildPlacement(placementMode.value, placementValue.value)
    config.setValue({
      ...config.value,
      placement: nextPlacement,
      compatibility_date: compatibilityDate.value.trim() || undefined,
      compatibility_flags: splitLines(compatibilityFlags.value),
      usage_model: usageModel.value.trim() === "standard" ? undefined : usageModel.value.trim(),
      env_vars: buildPagesMapByKind(envVars.value, "env_vars", initialEnvVars),
      kv_namespaces: buildPagesMapByKind(kvNamespaces.value, "kv_namespaces"),
      d1_databases: buildPagesMapByKind(d1Databases.value, "d1_databases"),
      r2_buckets: buildPagesMapByKind(r2Buckets.value, "r2_buckets"),
      services: buildPagesMapByKind(services.value, "services"),
    })
  }, [placementMode.value, placementValue.value, compatibilityDate.value, compatibilityFlags.value, usageModel.value, envVars.value, kvNamespaces.value, d1Databases.value, r2Buckets.value, services.value])

  return (
    <>
      <Section title={`${title} 运行时`}>
        <Picker title={"区域"} value={placementMode}>
          <Text tag={"off"}>默认</Text>
          <Text tag={"smart"}>smart</Text>
          <Text tag={"region"}>region</Text>
          <Text tag={"host"}>host</Text>
          <Text tag={"hostname"}>hostname</Text>
        </Picker>
        {placementMode.value !== "off" && placementMode.value !== "smart" ? (
          <TextField
            title={`Placement ${placementMode.value}`}
            value={placementValue}
            prompt={placementPrompt(placementMode.value)}
          />
        ) : null}
        <TextField title={"兼容日期"} value={compatibilityDate} prompt={"例如: 2026-04-01"} />
        <Picker title={"Usage Model"} value={usageModel}>
          <Text tag={"standard"}>standard</Text>
          <Text tag={"bundled"}>bundled</Text>
          <Text tag={"unbound"}>unbound</Text>
        </Picker>
        <TextField title={"兼容性标志"} value={compatibilityFlags} axis={"vertical"} prompt={"每行一个 flag"} />
      </Section>
      <PagesBindingListEditor title={`${title} Env Vars`} items={envVars} emptyLabel={"暂无环境变量"} kind={"env_vars"} />
      <PagesBindingListEditor title={`${title} KV`} items={kvNamespaces} emptyLabel={"暂无 KV 绑定"} kind={"kv_namespaces"} />
      <PagesBindingListEditor title={`${title} D1`} items={d1Databases} emptyLabel={"暂无 D1 绑定"} kind={"d1_databases"} />
      <PagesBindingListEditor title={`${title} R2`} items={r2Buckets} emptyLabel={"暂无 R2 绑定"} kind={"r2_buckets"} />
      <PagesBindingListEditor title={`${title} Services`} items={services} emptyLabel={"暂无 Service 绑定"} kind={"services"} />
    </>
  )
}

function PagesBindingListEditor({
  title,
  items,
  emptyLabel,
  kind,
}: {
  title: string
  items: { value: PagesBindingItem[]; setValue: (value: PagesBindingItem[]) => void }
  emptyLabel: string
  kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"
}) {
  return (
    <Section title={title}>
      {items.value.length === 0 ? (
        <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{emptyLabel}</Text>
      ) : null}
      {items.value.map((item: PagesBindingItem, index: number) => (
        <HStack key={`${title}-${item.binding}-${index}`} padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }}>
          <Button
            action={() => {
              Navigation.present(
                <PagesBindingItemEditor
                  title={item.binding || `条目 ${index + 1}`}
                  initialItem={item}
                  kind={kind}
                  existingBindings={items.value.map((entry: PagesBindingItem) => entry.binding)}
                  onSave={(nextItem: PagesBindingItem) => {
                    const nextItems = items.value.slice()
                    nextItems[index] = nextItem
                    items.setValue(nextItems)
                  }}
                />
              )
            }}
            buttonStyle={"plain"}
          >
            <HStack frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
              <VStack alignment={"leading"} spacing={2}>
                <Text>{item.binding || "未命名绑定"}</Text>
                <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{describePagesBinding(item, kind)}</Text>
              </VStack>
              <Spacer />
              <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
            </HStack>
          </Button>
          <Button
            title={"删除"}
            foregroundStyle={"red"}
            action={() => {
              items.setValue(items.value.filter((_: PagesBindingItem, currentIndex: number) => currentIndex !== index))
            }}
          />
        </HStack>
      ))}
      <Button
        action={() => {
          Navigation.present(
            <PagesBindingItemEditor
              title={"新增条目"}
              initialItem={{ binding: "", value: "" }}
              kind={kind}
              existingBindings={items.value.map((entry: PagesBindingItem) => entry.binding)}
              onSave={(nextItem: PagesBindingItem) => {
                items.setValue([...items.value, nextItem])
              }}
            />
          )
        }}
        buttonStyle={"plain"}
      >
        <HStack padding={{ vertical: 6 }}>
          <Image systemName={"plus.circle.fill"} foregroundStyle={yellow} />
          <Text>新增条目</Text>
        </HStack>
      </Button>
    </Section>
  )
}

function PagesBindingItemEditor({
  title,
  initialItem,
  kind,
  existingBindings,
  onSave,
}: {
  title: string
  initialItem: PagesBindingItem
  kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"
  existingBindings: string[]
  onSave: (item: PagesBindingItem) => void
}) {
  const dismiss = Navigation.useDismiss()
  const loadingOptions = useObservable<boolean>(false)
  const binding = useObservable<string>(initialItem.binding || "")
  const value = useObservable<string>(initialItem.value || "")

  async function handleSave(): Promise<void> {
    if (!binding.value.trim()) {
      await Dialog.alert({ message: "请输入绑定名称" })
      return
    }
    const nextBinding = binding.value.trim()
    const initialBinding = initialItem.binding.trim()
    const duplicateCount = existingBindings
      .map((item: string) => item.trim())
      .filter((item: string) => item === nextBinding).length
    const allowedCount = nextBinding === initialBinding ? 1 : 0
    if (duplicateCount > allowedCount) {
      await Dialog.alert({ message: `绑定名称 ${nextBinding} 已存在` })
      return
    }
    if (!value.value.trim()) {
      await Dialog.alert({ message: `请输入${pagesValueLabel(kind)}` })
      return
    }
    onSave({
      binding: nextBinding,
      value: value.value.trim(),
    })
    dismiss()
  }

  async function chooseExistingOption(): Promise<void> {
    try {
      loadingOptions.setValue(true)
      const { options, title: pickerTitle } = await loadPagesBindingOptions(kind)
      if (options.length === 0) {
        await Dialog.alert({ message: "当前账号下没有可用选项，请手动填写" })
        return
      }

      Navigation.present(
        <BindingOptionPicker
          title={pickerTitle}
          options={options}
          onSelect={(selected: BindingOption) => {
            value.setValue(selected.value)
          }}
        />
      )
    } catch (e: unknown) {
      await Dialog.alert({
        title: "读取现有资源失败",
        message: `${e instanceof Error ? e.message : "无法加载资源列表"}\n\n你仍然可以继续手动填写。`,
      })
    } finally {
      loadingOptions.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={title}
        toolbar={{
          topBarLeading: [<Button title={"取消"} action={dismiss} />],
          topBarTrailing: [<Button title={"保存"} action={handleSave} />],
        }}
      >
        <Section title={"字段"}>
          <TextField title={"Binding"} value={binding} prompt={"例如: DB"} />
          <TextField title={pagesValueLabel(kind)} value={value} prompt={pagesValuePrompt(kind)} />
          {kind !== "env_vars" ? (
            <Button action={chooseExistingOption} buttonStyle={"plain"} disabled={loadingOptions.value}>
              <HStack padding={{ vertical: 4 }}>
                <Image systemName={"list.bullet"} foregroundStyle={yellow} />
                <Text>{loadingOptions.value ? "读取中..." : "从现有资源选择"}</Text>
              </HStack>
            </Button>
          ) : null}
        </Section>
      </List>
    </NavigationStack>
  )
}

async function loadBindingOptions(kind: WorkerBindingKind): Promise<{ title: string; options: BindingOption[] }> {
  if (kind === "kv_namespace") {
    return { title: "选择 KV Namespace", options: await api.listKvNamespaceOptions() }
  }
  if (kind === "r2_bucket") {
    return { title: "选择 R2 Bucket", options: await api.listR2BucketOptions() }
  }
  if (kind === "d1") {
    return { title: "选择 D1 数据库", options: await api.listD1DatabaseOptions() }
  }
  if (kind === "service") {
    return { title: "选择 Worker Service", options: await api.listWorkerServiceOptions() }
  }
  return { title: "无可选项", options: [] }
}

async function loadPagesBindingOptions(
  kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"
): Promise<{ title: string; options: BindingOption[] }> {
  if (kind === "kv_namespaces") {
    return { title: "选择 KV Namespace", options: await api.listKvNamespaceOptions() }
  }
  if (kind === "d1_databases") {
    return { title: "选择 D1 数据库", options: await api.listD1DatabaseOptions() }
  }
  if (kind === "r2_buckets") {
    return { title: "选择 R2 Bucket", options: await api.listR2BucketOptions() }
  }
  if (kind === "services") {
    return { title: "选择 Worker Service", options: await api.listWorkerServiceOptions() }
  }
  return { title: "无可选项", options: [] }
}

function BindingOptionPicker({
  title,
  options,
  onSelect,
}: {
  title: string
  options: BindingOption[]
  onSelect: (option: BindingOption) => void
}) {
  const dismiss = Navigation.useDismiss()

  return (
    <NavigationStack>
      <List
        navigationTitle={title}
        toolbar={{
          topBarLeading: [<Button title={"取消"} action={dismiss} />],
        }}
      >
        <Section>
          {options.map((option: BindingOption, index: number) => (
            <Button
              key={`${option.value}-${index}`}
              action={() => {
                onSelect(option)
                dismiss()
              }}
              buttonStyle={"plain"}
            >
              <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <VStack alignment={"leading"} spacing={2}>
                  <Text>{option.label}</Text>
                  {option.subtitle ? (
                    <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                      {option.subtitle}
                    </Text>
                  ) : null}
                </VStack>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
          ))}
        </Section>
      </List>
    </NavigationStack>
  )
}

function normalizeWorkerBindings(bindings: unknown): WorkerBindingItem[] {
  if (!Array.isArray(bindings)) return []
  return bindings
    .map((item: unknown) => {
      const source = item as Record<string, unknown>
      const type = stringValue(source.type) as WorkerBindingKind
      if (!["kv_namespace", "plain_text", "json", "r2_bucket", "d1", "service"].includes(type)) {
        return null
      }
      return {
        type,
        name: stringValue(source.name),
        namespace_id: stringValue(source.namespace_id),
        text: source.text === undefined ? "" : String(source.text),
        json: source.json === undefined ? "" : JSON.stringify(source.json, null, 2),
        bucket_name: stringValue(source.bucket_name),
        database_id: stringValue(source.id || source.database_id),
        service: stringValue(source.service),
        environment: stringValue(source.environment),
      }
    })
    .filter(Boolean) as WorkerBindingItem[]
}

function getUnsupportedWorkerBindings(bindings: unknown): Record<string, unknown>[] {
  if (!Array.isArray(bindings)) return []
  return bindings.filter((item: unknown) => {
    const type = stringValue((item as Record<string, unknown>).type)
    return !["kv_namespace", "plain_text", "json", "r2_bucket", "d1", "service"].includes(type)
  }) as Record<string, unknown>[]
}

function buildWorkerBindings(bindings: WorkerBindingItem[]): Record<string, unknown>[] {
  return bindings.map((item: WorkerBindingItem) => {
    if (item.type === "kv_namespace") {
      return { type: item.type, name: item.name.trim(), namespace_id: item.namespace_id?.trim() || "" }
    }
    if (item.type === "plain_text") {
      return { type: item.type, name: item.name.trim(), text: item.text || "" }
    }
    if (item.type === "json") {
      return { type: item.type, name: item.name.trim(), json: item.json?.trim() ? JSON.parse(item.json) : {} }
    }
    if (item.type === "r2_bucket") {
      return { type: item.type, name: item.name.trim(), bucket_name: item.bucket_name?.trim() || "" }
    }
    if (item.type === "d1") {
      return { type: item.type, name: item.name.trim(), id: item.database_id?.trim() || "" }
    }
    return {
      type: item.type,
      name: item.name.trim(),
      service: item.service?.trim() || "",
      ...(item.environment?.trim() ? { environment: item.environment.trim() } : {}),
    }
  })
}

function describeWorkerBinding(item: WorkerBindingItem): string {
  if (item.type === "kv_namespace") return `KV: ${item.namespace_id || "未设置 Namespace ID"}`
  if (item.type === "plain_text") return `Text Var: ${truncate(item.text || "")}`
  if (item.type === "json") return `JSON Var: ${truncate(item.json || "{}")}`
  if (item.type === "r2_bucket") return `R2: ${item.bucket_name || "未设置 Bucket"}`
  if (item.type === "d1") return `D1: ${item.database_id || "未设置 Database ID"}`
  return `Service: ${item.service || "未设置 Service"}${item.environment ? ` (${item.environment})` : ""}`
}

function extractPlacementState(placement: unknown): { mode: string; value: string } {
  const normalizedPlacement = normalizePlacementForEditor(placement)
  if (!normalizedPlacement) return { mode: "off", value: "" }
  if (normalizedPlacement.mode === "smart") return { mode: "smart", value: "" }
  const target = Array.isArray(normalizedPlacement.target) ? normalizedPlacement.target[0] : undefined
  if (target && typeof target === "object") {
    const targetRecord = target as Record<string, unknown>
    if (typeof targetRecord.region === "string") return { mode: "region", value: targetRecord.region }
    if (typeof targetRecord.host === "string") return { mode: "host", value: targetRecord.host }
    if (typeof targetRecord.hostname === "string") return { mode: "hostname", value: targetRecord.hostname }
  }
  return { mode: "off", value: "" }
}

function buildPlacement(mode: string, placementValue: string): Record<string, unknown> | undefined {
  if (mode === "smart") return { mode: "smart" }
  if (mode === "region") return { mode: "targeted", target: [{ region: placementValue.trim() }] }
  if (mode === "host") return { mode: "targeted", target: [{ host: placementValue.trim() }] }
  if (mode === "hostname") return { mode: "targeted", target: [{ hostname: placementValue.trim() }] }

  return undefined
}

function extractCpuMs(limits: unknown): string {
  const cpuMs = (limits as Record<string, unknown> | undefined)?.cpu_ms
  return cpuMs === undefined || cpuMs === null ? "" : String(cpuMs)
}

function buildWorkerLimits(existingLimits: unknown, cpuMs: string): Record<string, unknown> | undefined {
  const nextLimits = { ...((existingLimits as Record<string, unknown>) || {}) }
  const trimmed = cpuMs.trim()
  if (!trimmed) {
    delete nextLimits.cpu_ms
  } else {
    nextLimits.cpu_ms = Number(trimmed)
  }
  return Object.keys(nextLimits).length > 0 ? nextLimits : undefined
}

function validateCpuMs(cpuMs: string): string | null {
  const trimmed = cpuMs.trim()
  if (!trimmed) return null

  if (!/^\d+$/.test(trimmed)) {
    return "CPU 限制必须是非负整数毫秒数"
  }

  return null
}

function validatePlacement(mode: string, value: string): string | null {
  if (mode === "region" || mode === "host" || mode === "hostname") {
    if (!value.trim()) {
      return `请输入 Placement ${mode} 值`
    }
  }

  return null
}

function placementPrompt(mode: string): string {
  if (mode === "region") return "例如: aws:us-east-1 或 weur"
  if (mode === "host") return "例如: api.internal"
  if (mode === "hostname") return "例如: edge.example.com"
  return ""
}

function normalizePlacementForEditor(placement: unknown): Record<string, unknown> | undefined {
  if (!placement || typeof placement !== "object") return undefined

  const source = placement as Record<string, unknown>
  const mode = stringValue(source.mode)
  if (mode === "smart") return { mode: "smart" }

  const region = stringValue(source.region)
  if (region) return { mode: "targeted", target: [{ region }] }

  const host = stringValue(source.host)
  if (host) return { mode: "targeted", target: [{ host }] }

  const hostname = stringValue(source.hostname)
  if (hostname) return { mode: "targeted", target: [{ hostname }] }

  const target = Array.isArray(source.target) ? source.target[0] : undefined
  if (!target || typeof target !== "object") return undefined

  const targetRecord = target as Record<string, unknown>
  const targetRegion = stringValue(targetRecord.region)
  if (targetRegion) return { mode: "targeted", target: [{ region: targetRegion }] }

  const targetHost = stringValue(targetRecord.host)
  if (targetHost) return { mode: "targeted", target: [{ host: targetHost }] }

  const targetHostname = stringValue(targetRecord.hostname)
  if (targetHostname) return { mode: "targeted", target: [{ hostname: targetHostname }] }

  return undefined
}

function normalizePagesMap(source: unknown, kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"): PagesBindingItem[] {
  if (!source || typeof source !== "object") return []
  return Object.entries(source as Record<string, unknown>)
    .map(([binding, value]) => {
      if (!binding.trim() || value === null || value === undefined) return null

      const normalizedValue = value && typeof value === "object"
        ? extractPagesBindingPrimaryValue(value as Record<string, unknown>, kind)
        : value
      const stringifiedValue = stringifyBindingValue(normalizedValue)
      if (!stringifiedValue) return null

      return { binding, value: stringifiedValue }
    })
    .filter(Boolean) as PagesBindingItem[]
}

function buildPagesMapByKind(
  items: PagesBindingItem[],
  kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services",
  original?: Record<string, unknown>
): Record<string, unknown> | undefined {
  const result: Record<string, unknown> = {}
  items.forEach((item: PagesBindingItem) => {
    const binding = item.binding.trim()
    const value = item.value.trim()
    if (!binding || !value) return
    result[binding] = buildPagesEntry(kind, value)
  })

  // Cloudflare 官方文档要求：删除 Pages 环境变量时，将对应 key 设为 null，而不是省略。
  if (kind === "env_vars" && original) {
    Object.keys(original).forEach((binding: string) => {
      if (!(binding in result)) {
        result[binding] = null
      }
    })
  }

  return Object.keys(result).length > 0 ? result : undefined
}

function describePagesBinding(item: PagesBindingItem, kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"): string {
  const label = pagesValueLabel(kind)
  return item.value ? `${label}: ${item.value}` : "未设置值"
}

function buildPagesEntry(kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services", value: string): Record<string, unknown> {
  if (kind === "env_vars") {
    return {
      type: "plain_text",
      value,
    }
  }
  if (kind === "kv_namespaces") {
    return {
      namespace_id: value,
    }
  }
  if (kind === "d1_databases") {
    return {
      id: value,
    }
  }
  if (kind === "r2_buckets") {
    return {
      bucket_name: value,
    }
  }
  return {
    service: value,
  }
}

function extractPagesBindingPrimaryValue(record: Record<string, unknown>, kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"): unknown {
  if (kind === "env_vars") return record.value
  if (kind === "kv_namespaces") return record.namespace_id
  if (kind === "d1_databases") return record.id
  if (kind === "r2_buckets") return record.bucket_name
  return record.service
}

function pagesValueLabel(kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"): string {
  if (kind === "env_vars") return "值"
  if (kind === "kv_namespaces") return "Namespace ID"
  if (kind === "d1_databases") return "Database ID"
  if (kind === "r2_buckets") return "Bucket"
  return "Service"
}

function pagesValuePrompt(kind: "env_vars" | "kv_namespaces" | "d1_databases" | "r2_buckets" | "services"): string {
  if (kind === "env_vars") return "例如: https://api.example.com"
  if (kind === "kv_namespaces") return "例如: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
  if (kind === "d1_databases") return "例如: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
  if (kind === "r2_buckets") return "例如: assets-bucket"
  return "例如: auth-service"
}

function sanitizePagesConfig(config: PagesDeploymentConfig): PagesDeploymentConfig {
  const nextConfig = { ...config }
  const normalizedPlacement = normalizePlacementForEditor(nextConfig.placement)
  if (normalizedPlacement) nextConfig.placement = normalizedPlacement
  else delete nextConfig.placement
  if (!nextConfig.compatibility_date) delete nextConfig.compatibility_date
  if (!nextConfig.compatibility_flags || nextConfig.compatibility_flags.length === 0) delete nextConfig.compatibility_flags
  if (!nextConfig.usage_model) delete nextConfig.usage_model
  if (!nextConfig.env_vars || Object.keys(nextConfig.env_vars).length === 0) delete nextConfig.env_vars
  if (!nextConfig.kv_namespaces || Object.keys(nextConfig.kv_namespaces).length === 0) delete nextConfig.kv_namespaces
  if (!nextConfig.d1_databases || Object.keys(nextConfig.d1_databases).length === 0) delete nextConfig.d1_databases
  if (!nextConfig.r2_buckets || Object.keys(nextConfig.r2_buckets).length === 0) delete nextConfig.r2_buckets
  if (!nextConfig.services || Object.keys(nextConfig.services).length === 0) delete nextConfig.services
  return nextConfig
}

function cloneConfig(config?: PagesDeploymentConfig): PagesDeploymentConfig {
  return JSON.parse(JSON.stringify(config || {})) as PagesDeploymentConfig
}

function cloneRecord(source: unknown): Record<string, unknown> {
  if (!source || typeof source !== "object" || Array.isArray(source)) return {}
  return JSON.parse(JSON.stringify(source)) as Record<string, unknown>
}

interface PagesConfigChangeSet {
  previewChanged: boolean
  productionChanged: boolean
  hasChanges: boolean
}

function getPagesConfigChangeSet(
  previous: { preview?: PagesDeploymentConfig; production?: PagesDeploymentConfig },
  next: { preview?: PagesDeploymentConfig; production?: PagesDeploymentConfig }
): PagesConfigChangeSet {
  const prevPreview = sanitizePagesConfig(cloneConfig(previous.preview))
  const prevProduction = sanitizePagesConfig(cloneConfig(previous.production))
  const nextPreview = sanitizePagesConfig(cloneConfig(next.preview))
  const nextProduction = sanitizePagesConfig(cloneConfig(next.production))

  const previewChanged = stableJsonStringify(prevPreview) !== stableJsonStringify(nextPreview)
  const productionChanged = stableJsonStringify(prevProduction) !== stableJsonStringify(nextProduction)

  return {
    previewChanged,
    productionChanged,
    hasChanges: previewChanged || productionChanged,
  }
}

function stableJsonStringify(value: unknown): string {
  return JSON.stringify(sortObjectKeysDeep(value))
}

function sortObjectKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => sortObjectKeysDeep(item))
  if (!value || typeof value !== "object") return value

  const record = value as Record<string, unknown>
  const next: Record<string, unknown> = {}
  Object.keys(record).sort().forEach((key: string) => {
    next[key] = sortObjectKeysDeep(record[key])
  })
  return next
}

async function retryLatestProductionDeployment(projectName: string, productionBranch?: string): Promise<PagesDeployment | null> {
  const deployments = await api.getPagesDeployments(projectName)
  const normalizedBranch = productionBranch?.trim()
  const target = deployments.find((deployment: PagesDeployment) => {
    if (!deployment.id) return false
    if (deployment.environment !== "production") return false

    const branch = deployment.deployment_trigger?.metadata?.branch?.trim()
    if (!normalizedBranch) return true
    return !branch || branch === normalizedBranch
  }) || null

  if (!target?.id) {
    return null
  }

  return api.retryPagesDeployment(projectName, target.id)
}

function splitLines(value: string): string[] {
  return value.split("\n").map((item: string) => item.trim()).filter(Boolean)
}

function findDuplicateNames(items: string[]): string[] {
  const seen = new Set<string>()
  const duplicates = new Set<string>()

  items
    .map((item: string) => item.trim())
    .filter(Boolean)
    .forEach((item: string) => {
      if (seen.has(item)) {
        duplicates.add(item)
      } else {
        seen.add(item)
      }
    })

  return Array.from(duplicates)
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function stringifyBindingValue(value: unknown): string {
  if (value === undefined || value === null) return ""
  if (typeof value === "string") return value
  return JSON.stringify(value)
}

function parseJsonEditorValue(value: string): unknown {
  const sanitized = value
    .replace(/^\uFEFF/, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/,(\s*[}\]])/g, "$1")
    .trim()

  if (!sanitized) {
    throw new Error("请输入 JSON 内容")
  }

  try {
    return JSON.parse(sanitized)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "JSON 解析失败"
    throw new Error(`JSON 格式错误: ${message}\n\n请检查是否有多余逗号、注释或未闭合的引号。`)
  }
}

function isJsonString(value: string): boolean {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

function truncate(value: string, maxLength: number = 36): string {
  if (value.length <= maxLength) return value
  return value.slice(0, maxLength) + "..."
}

function guessEditorExt(scriptName: string): "tsx" | "ts" | "js" | "jsx" {
  if (scriptName.endsWith(".tsx")) return "tsx"
  if (scriptName.endsWith(".ts")) return "ts"
  if (scriptName.endsWith(".jsx")) return "jsx"
  return "js"
}
