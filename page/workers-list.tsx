import {
  Button,
  HStack,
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
  Image,
} from "scripting"
import { api, WorkerInfo } from "../util/api"
import { View as WorkerDetailView } from "./worker-detail"
import { pagesBlue, yellow } from "../util/const"

export function View() {
  const dismiss = Navigation.useDismiss()
  const data = useObservable<WorkerInfo[]>([])
  const warnings = useObservable<string[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const workers = await api.getWorkersList()
      data.setValue(workers)
      warnings.setValue(api.getWorkersListWarnings())
    } catch (e) {
      warnings.setValue([])
      error.setValue(e instanceof Error ? e.message : "获取 Workers/Pages 列表失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  async function openCreateMenu() {
    const actionIndex = await Dialog.actionSheet({
      title: "新建项目",
      message: "选择要创建的项目类型",
      actions: [
        { label: "创建 Worker" },
        { label: "创建 Pages" },
      ],
    })

    if (actionIndex === 0) {
      Navigation.present(<WorkerEditor onSave={fetchData} />)
    } else if (actionIndex === 1) {
      Navigation.present(<PagesProjectEditor onSave={fetchData} />)
    }
  }

  return (
    <NavigationStack>
      <StackView
        data={data}
        warnings={warnings}
        loading={loading}
        error={error}
        fetchData={fetchData}
        navigationTitle={"Workers/Pages 管理"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={openCreateMenu}
            />,
          ],
        }}
      />
    </NavigationStack>
  )
}

interface StackViewProps {
  data: { value: WorkerInfo[] }
  warnings: { value: string[] }
  loading: { value: boolean }
  error: { value: string | null }
  fetchData: () => Promise<void>
}

function StackView({ data, warnings, loading, error, fetchData }: StackViewProps) {
  if (loading.value) {
    return <ProgressView />
  }

  if (error.value) {
    return (
      <VStack padding={20} spacing={10}>
        <Text foregroundStyle={"red"}>{error.value}</Text>
        <Button title={"重试"} action={fetchData} />
      </VStack>
    )
  }

  if (data.value.length === 0) {
    return (
      <List>
        {warnings.value.length > 0 ? (
          <Section title={"读取告警"}>
            {warnings.value.map((warning: string, index: number) => (
              <Text key={index} font={"caption"} foregroundStyle={"orange"}>
                {warning}
              </Text>
            ))}
          </Section>
        ) : null}
        <Section>
          <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
            <Image systemName={"tray"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
            <Text foregroundStyle={"secondaryLabel"}>暂无 Worker/Pages 项目</Text>
            <Text font={"caption"} foregroundStyle={"tertiaryLabel"}>
              点击右上角 + 创建新的 Worker
            </Text>
          </VStack>
        </Section>
      </List>
    )
  }

  return (
    <List refreshable={fetchData}>
      {warnings.value.length > 0 ? (
        <Section title={"读取告警"}>
          {warnings.value.map((warning: string, index: number) => (
            <Text key={index} font={"caption"} foregroundStyle={"orange"}>
              {warning}
            </Text>
          ))}
        </Section>
      ) : null}
      <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>点击项目查看详情，Worker 可左滑删除</Text>}>
        {data.value.map((worker: WorkerInfo, index: number) => (
          <WorkerRow
            key={index}
            worker={worker}
            onRefresh={fetchData}
          />
        ))}
      </Section>
    </List>
  )
}

interface WorkerRowProps {
  worker: WorkerInfo
  onRefresh: () => Promise<void>
}

function WorkerRow({ worker, onRefresh }: WorkerRowProps) {
  async function handleDelete() {
    const confirmed = await Dialog.confirm({
      title: "确认删除",
      message: `确定要删除 Worker "${worker.id}" 吗？此操作不可恢复。`,
      cancelLabel: "取消",
      confirmLabel: "删除",
    })
    if (confirmed) {
      try {
        await api.deleteWorker(worker.id)
        await onRefresh()
      } catch (e) {
        Dialog.alert({
          message: e instanceof Error ? e.message : "删除失败",
        })
      }
    }
  }

  async function handleAction() {
    const actionIndex = await Dialog.actionSheet({
      title: worker.id,
      message: "选择操作",
      actions: worker.itemType === "pages"
        ? [{ label: "查看详情" }]
        : [
            { label: "查看详情" },
            { label: "删除", destructive: true },
          ],
    })
    if (actionIndex === 0) {
      Navigation.present(<WorkerDetailView worker={worker} onSaved={onRefresh} />)
    } else if (actionIndex === 1 && worker.itemType !== "pages") {
      await handleDelete()
    }
  }

  return (
    <Button
      action={handleAction}
      buttonStyle={"plain"}
    >
      <HStack padding={12} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
        <VStack alignment={"leading"} spacing={4}>
          <HStack spacing={8}>
            <Image
              systemName={worker.itemType === "pages" ? "doc.richtext" : "bolt.fill"}
              foregroundStyle={worker.itemType === "pages" ? pagesBlue : yellow}
              font={"subheadline"}
            />
            <Text font={"headline"}>{worker.id}</Text>
            <Text
              font={"caption2"}
              foregroundStyle={worker.itemType === "pages" ? pagesBlue : yellow}
              bold
            >
              {worker.itemType === "pages" ? "Pages" : "Worker"}
            </Text>
          </HStack>
          {worker.created_on ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              创建于: {new Date(worker.created_on).toLocaleDateString("zh-CN")}
            </Text>
          ) : null}
          {worker.modified_on ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              更新于: {new Date(worker.modified_on).toLocaleDateString("zh-CN")}
            </Text>
          ) : null}
        </VStack>
        <Spacer />
        <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
      </HStack>
    </Button>
  )
}

// Worker 编辑器组件
interface WorkerEditorProps {
  onSave?: () => Promise<void>
}

function WorkerEditor({ onSave }: WorkerEditorProps) {
  const dismiss = Navigation.useDismiss()
  const scriptName = useObservable<string>("")
  const scriptContent = useObservable<string>(DEFAULT_WORKER_SCRIPT)
  const saving = useObservable<boolean>(false)

  async function handleImportFromFile() {
    try {
      const files = await DocumentPicker.pickFiles({
              types: ["public.text", "public.source-code", "public.script"],
            })
      if (files && files.length > 0) {
        const content = await FileManager.readAsString(files[0])
        scriptContent.setValue(content)
        await Dialog.alert({ message: "文件导入成功" })
      }
    } catch (e) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "导入文件失败",
      })
    }
  }

  async function handlePasteFromClipboard() {
    try {
      const text = await Pasteboard.getString()
      if (text) {
        scriptContent.setValue(text)
        await Dialog.alert({ message: "已从剪贴板粘贴" })
      } else {
        Dialog.alert({ message: "剪贴板为空" })
      }
    } catch (e) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "粘贴失败",
      })
    }
  }

  async function handleSave() {
    const name = scriptName.value.trim()
    if (!name) {
      Dialog.alert({ message: "请输入 Worker 名称" })
      return
    }

    // 验证名称格式
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name)) {
      Dialog.alert({
        message: "Worker 名称只能包含小写字母、数字和连字符，且必须以字母或数字开头和结尾",
      })
      return
    }

    const content = scriptContent.value.trim()
    if (!content) {
      Dialog.alert({ message: "请输入 Worker 脚本内容" })
      return
    }

    try {
      saving.setValue(true)
      await api.createWorker(name, content)
      if (onSave) await onSave()
      dismiss()
    } catch (e) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "创建失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"创建 Worker"}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [
            saving.value ? (
              <ProgressView />
            ) : (
              <Button title={"创建"} action={handleSave} />
            ),
          ],
        }}
      >
        <Section
          header={<Text font={"headline"}>基本信息</Text>}
          footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>名称只能包含小写字母、数字和连字符</Text>}
        >
          <TextField
            title={"Worker 名称"}
            value={scriptName}
            prompt={"例如: my-worker"}
          />
        </Section>

        <Section
          header={<Text font={"headline"}>脚本内容</Text>}
          footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>输入 JavaScript 代码，将在 Cloudflare 边缘节点执行</Text>}
        >
          <TextField
            title={"脚本"}
            value={scriptContent}
            prompt={"输入 Worker 脚本代码"}
            axis={"vertical"}
          />
        </Section>

        <Section header={<Text font={"headline"}>导入代码</Text>}>
          <Button action={handleImportFromFile} buttonStyle={"plain"}>
            <HStack padding={{ vertical: 4 }}>
              <Image systemName={"doc.badge.arrow.up"} foregroundStyle={yellow} />
              <Text>从文件导入</Text>
            </HStack>
          </Button>
          <Button action={handlePasteFromClipboard} buttonStyle={"plain"}>
            <HStack padding={{ vertical: 4 }}>
              <Image systemName={"doc.on.clipboard"} foregroundStyle={yellow} />
              <Text>从剪贴板粘贴</Text>
            </HStack>
          </Button>
        </Section>

        <Section header={<Text font={"headline"}>模板</Text>}>
          <Button
            action={() => scriptContent.setValue(DEFAULT_WORKER_SCRIPT)}
            buttonStyle={"plain"}
          >
            <HStack padding={{ vertical: 4 }}>
              <Image systemName={"doc.text"} foregroundStyle={yellow} />
              <Text>Hello World 模板</Text>
            </HStack>
          </Button>
          <Button
            action={() => scriptContent.setValue(REDIRECT_WORKER_SCRIPT)}
            buttonStyle={"plain"}
          >
            <HStack padding={{ vertical: 4 }}>
              <Image systemName={"arrow.right.arrow.left"} foregroundStyle={yellow} />
              <Text>重定向模板</Text>
            </HStack>
          </Button>
          <Button
            action={() => scriptContent.setValue(JSON_API_WORKER_SCRIPT)}
            buttonStyle={"plain"}
          >
            <HStack padding={{ vertical: 4 }}>
              <Image systemName={"curlybraces"} foregroundStyle={yellow} />
              <Text>JSON API 模板</Text>
            </HStack>
          </Button>
        </Section>
      </List>
    </NavigationStack>
  )
}

interface PagesProjectEditorProps {
  onSave?: () => Promise<void>
}

function PagesProjectEditor({ onSave }: PagesProjectEditorProps) {
  const dismiss = Navigation.useDismiss()
  const projectName = useObservable<string>("")
  const productionBranch = useObservable<string>("main")
  const saving = useObservable<boolean>(false)

  async function handleSave() {
    const name = projectName.value.trim()
    const branch = productionBranch.value.trim()

    if (!name) {
      Dialog.alert({ message: "请输入 Pages 项目名称" })
      return
    }

    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name)) {
      Dialog.alert({
        message: "Pages 项目名称只能包含小写字母、数字和连字符，且必须以字母或数字开头和结尾",
      })
      return
    }

    if (!branch) {
      Dialog.alert({ message: "请输入生产分支名称" })
      return
    }

    try {
      saving.setValue(true)
      const project = await api.createPagesProject({
        name,
        production_branch: branch,
      })
      if (onSave) await onSave()
      await Dialog.alert({
        title: "创建成功",
        message: `${project.id} 已创建${project.subdomain ? `\n默认域名: ${project.subdomain}` : ""}`,
      })
      dismiss()
    } catch (e) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "创建 Pages 项目失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"创建 Pages"}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [
            saving.value ? (
              <ProgressView />
            ) : (
              <Button title={"创建"} action={handleSave} />
            ),
          ],
        }}
      >
        <Section
          header={<Text font={"headline"}>基本信息</Text>}
          footer={
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              创建的是 Direct Upload Pages 项目。创建完成后可直接进入部署管理上传 ZIP、目录或多文件。
            </Text>
          }
        >
          <TextField
            title={"项目名称"}
            value={projectName}
            prompt={"例如: my-pages-site"}
          />
          <TextField
            title={"生产分支"}
            value={productionBranch}
            prompt={"例如: main"}
          />
        </Section>
      </List>
    </NavigationStack>
  )
}

// 默认 Worker 脚本模板
const DEFAULT_WORKER_SCRIPT = `addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  return new Response('Hello World!', {
    headers: { 'content-type': 'text/plain' },
  })
}`

// 重定向 Worker 脚本模板
const REDIRECT_WORKER_SCRIPT = `addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  const url = new URL(request.url)
  // 修改为你要重定向的目标地址
  const targetUrl = 'https://example.com' + url.pathname
  return Response.redirect(targetUrl, 301)
}`

// JSON API Worker 脚本模板
const JSON_API_WORKER_SCRIPT = `addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  const data = {
    message: 'Hello from Cloudflare Workers!',
    timestamp: new Date().toISOString(),
    method: request.method,
    url: request.url,
  }
  
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  })
}`
