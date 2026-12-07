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
  D1DatabaseInfo,
  D1QueryResult,
  KvKeyInfo,
  KvNamespaceInfo,
  R2BucketInfo,
} from "../util/api"
import { yellow } from "../util/const"

export function View() {
  const dismiss = Navigation.useDismiss()

  return (
    <NavigationStack>
      <List
        navigationTitle={"存储与数据库"}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
        }}
      >
        <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>优先提供基础可用功能：KV 键值编辑、D1 SQL 执行、R2 Bucket 基础管理。</Text>}>
          <MenuRow
            title={"KV 存储"}
            subtitle={"命名空间、键值查看、新增、编辑、删除"}
            icon={"shippingbox"}
            action={() => Navigation.present(<KvNamespacesView />)}
          />
          <MenuRow
            title={"D1 数据库"}
            subtitle={"数据库列表、创建、删除、执行 SQL"}
            icon={"cylinder.split.1x2"}
            action={() => Navigation.present(<D1DatabasesView />)}
          />
          <MenuRow
            title={"R2 对象存储"}
            subtitle={"Bucket 列表、创建、查看基础信息、删除"}
            icon={"externaldrive.connected.to.line.below"}
            action={() => Navigation.present(<R2BucketsView />)}
          />
        </Section>
      </List>
    </NavigationStack>
  )
}

function MenuRow({
  title,
  subtitle,
  icon,
  action,
}: {
  title: string
  subtitle: string
  icon: string
  action: () => void
}) {
  return (
    <Button action={action} buttonStyle={"plain"}>
      <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
        <Image systemName={icon} foregroundStyle={yellow} />
        <VStack alignment={"leading"} spacing={2}>
          <Text>{title}</Text>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{subtitle}</Text>
        </VStack>
        <Spacer />
        <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
      </HStack>
    </Button>
  )
}

function ErrorState({ message, retry }: { message: string; retry: () => Promise<void> | void }) {
  return (
    <VStack padding={20} spacing={10}>
      <Text foregroundStyle={"red"}>{message}</Text>
      <Button title={"重试"} action={retry} />
    </VStack>
  )
}

function EmptyState({ icon, title, subtitle }: { icon: string; title: string; subtitle?: string }) {
  return (
    <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Image systemName={icon} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
      <Text foregroundStyle={"secondaryLabel"}>{title}</Text>
      {subtitle ? (
        <Text font={"caption"} foregroundStyle={"tertiaryLabel"}>{subtitle}</Text>
      ) : null}
    </VStack>
  )
}

function formatDate(value?: string): string {
  if (!value) return "-"
  try {
    return new Date(value).toLocaleString("zh-CN")
  } catch {
    return value
  }
}

function formatBytes(value?: number): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-"
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`
  return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function stringifyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

function KvNamespacesView() {
  const dismiss = Navigation.useDismiss()
  const namespaces = useObservable<KvNamespaceInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      namespaces.setValue(await api.listKvNamespaces())
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 KV Namespace 失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  if (loading.value) {
    return <ProgressView navigationTitle={"KV 存储"} />
  }

  if (error.value) {
    return (
      <NavigationStack>
        <ErrorState message={error.value} retry={fetchData} />
      </NavigationStack>
    )
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"KV 存储"}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
          topBarTrailing: [
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(
                  <KvNamespaceEditor
                    title={"新建 KV Namespace"}
                    confirmTitle={"创建"}
                    onSave={async (value: string) => {
                      await api.createKvNamespace(value)
                      await fetchData()
                    }}
                  />
                )
              }
            />,
          ],
        }}
        refreshable={fetchData}
      >
        {namespaces.value.length === 0 ? (
          <Section>
            <EmptyState icon={"shippingbox"} title={"暂无 KV Namespace"} subtitle={"点击右上角 + 创建新的 Namespace"} />
          </Section>
        ) : (
          <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>点击 Namespace 进入键值管理。</Text>}>
            {namespaces.value.map((namespace: KvNamespaceInfo) => (
              <Button
                key={namespace.id}
                action={() => Navigation.present(<KvNamespaceDetailView namespace={namespace} onUpdated={fetchData} />)}
                buttonStyle={"plain"}
              >
                <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                  <VStack alignment={"leading"} spacing={2}>
                    <Text>{namespace.title}</Text>
                    <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{namespace.id}</Text>
                  </VStack>
                  <Spacer />
                  <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                </HStack>
              </Button>
            ))}
          </Section>
        )}
      </List>
    </NavigationStack>
  )
}

function KvNamespaceEditor({
  title,
  confirmTitle,
  initialValue = "",
  onSave,
}: {
  title: string
  confirmTitle: string
  initialValue?: string
  onSave: (value: string) => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const value = useObservable<string>(initialValue)
  const saving = useObservable<boolean>(false)

  async function handleSave() {
    const nextValue = value.value.trim()
    if (!nextValue) {
      await Dialog.alert({ message: "请输入名称" })
      return
    }

    try {
      saving.setValue(true)
      await onSave(nextValue)
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "保存失败" })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={title}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [saving.value ? <ProgressView /> : <Button title={confirmTitle} action={handleSave} />],
        }}
      >
        <Section>
          <TextField title={"名称"} value={value} prompt={"例如: app-cache"} />
        </Section>
      </List>
    </NavigationStack>
  )
}

function KvNamespaceDetailView({
  namespace,
  onUpdated,
}: {
  namespace: KvNamespaceInfo
  onUpdated: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const keys = useObservable<KvKeyInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)
  const currentNamespace = useObservable<KvNamespaceInfo>(namespace)

  async function fetchKeys() {
    try {
      loading.setValue(true)
      error.setValue(null)
      keys.setValue(await api.listKvKeys(currentNamespace.value.id))
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 KV 键失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchKeys()
  }, [])

  async function handleDeleteNamespace() {
    const confirmed = await Dialog.confirm({
      title: "删除 Namespace",
      message: `确定删除 ${currentNamespace.value.title} 吗？此操作不可恢复。`,
      cancelLabel: "取消",
      confirmLabel: "删除",
    })
    if (!confirmed) return

    try {
      await api.deleteKvNamespace(currentNamespace.value.id)
      await onUpdated()
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "删除失败" })
    }
  }

  const toolbar = {
    topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
    topBarTrailing: [
      <Button
        title={"更多"}
        systemImage={"ellipsis.circle"}
        action={async () => {
          const index = await Dialog.actionSheet({
            title: currentNamespace.value.title,
            actions: [{ label: "重命名" }, { label: "删除", destructive: true }],
          })

          if (index === 0) {
            Navigation.present(
              <KvNamespaceEditor
                title={"重命名 Namespace"}
                confirmTitle={"保存"}
                initialValue={currentNamespace.value.title}
                onSave={async (value: string) => {
                  await api.updateKvNamespace(currentNamespace.value.id, value)
                  currentNamespace.setValue({ ...currentNamespace.value, title: value })
                  await onUpdated()
                }}
              />
            )
          } else if (index === 1) {
            await handleDeleteNamespace()
          }
        }}
      />,
      <Button
        title={"添加"}
        systemImage={"plus"}
        action={() =>
          Navigation.present(
            <KvValueEditor
              namespaceId={currentNamespace.value.id}
              namespaceTitle={currentNamespace.value.title}
              onSaved={fetchKeys}
            />
          )
        }
      />,
    ],
  }

  if (loading.value) {
    return (
      <NavigationStack>
        <List navigationTitle={currentNamespace.value.title} toolbar={toolbar} refreshable={fetchKeys}>
          <Section>
            <HStack padding={{ vertical: 16 }} frame={{ maxWidth: "infinity" }}>
              <Spacer />
              <ProgressView />
              <Spacer />
            </HStack>
          </Section>
        </List>
      </NavigationStack>
    )
  }

  return (
    <NavigationStack>
      <List navigationTitle={currentNamespace.value.title} toolbar={toolbar} refreshable={fetchKeys}>
        {error.value ? (
          <Section>
            <ErrorState message={error.value} retry={fetchKeys} />
          </Section>
        ) : (
          <>
            <Section title={"Namespace 信息"}>
              <VStack alignment={"leading"} spacing={4} padding={{ vertical: 6 }}>
                <Text font={"subheadline"}>{currentNamespace.value.title}</Text>
                <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{currentNamespace.value.id}</Text>
              </VStack>
            </Section>
            {keys.value.length === 0 ? (
              <Section>
                <EmptyState icon={"doc.text"} title={"暂无 KV 键值"} subtitle={"点击右上角 + 新建键值"} />
              </Section>
            ) : (
              <Section title={"键值"}>
                {keys.value.map((item: KvKeyInfo) => (
                  <Button
                    key={item.name}
                    action={() =>
                      Navigation.present(
                        <KvValueEditor
                          namespaceId={currentNamespace.value.id}
                          namespaceTitle={currentNamespace.value.title}
                          keyInfo={item}
                          onSaved={fetchKeys}
                        />
                      )
                    }
                    buttonStyle={"plain"}
                  >
                    <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                      <VStack alignment={"leading"} spacing={2}>
                        <Text>{item.name}</Text>
                        {item.expiration ? (
                          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                            过期时间: {formatDate(new Date(item.expiration * 1000).toISOString())}
                          </Text>
                        ) : null}
                      </VStack>
                      <Spacer />
                      <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                    </HStack>
                  </Button>
                ))}
                <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                  点击键名进入内容编辑页。
                </Text>
              </Section>
            )}
          </>
        )}
      </List>
    </NavigationStack>
  )
}

function KvValueEditor({
  namespaceId,
  namespaceTitle,
  keyInfo,
  onSaved,
}: {
  namespaceId: string
  namespaceTitle: string
  keyInfo?: KvKeyInfo
  onSaved: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const keyName = useObservable<string>(keyInfo?.name || "")
  const value = useObservable<string>("")
  const loading = useObservable<boolean>(!!keyInfo)
  const saving = useObservable<boolean>(false)
  const deleting = useObservable<boolean>(false)

  async function loadValue() {
    if (!keyInfo) return
    try {
      loading.setValue(true)
      value.setValue(await api.getKvValue(namespaceId, keyInfo.name))
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "读取 KV 值失败" })
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    loadValue()
  }, [])

  async function handleSave() {
    const nextKey = keyName.value.trim()
    if (!nextKey) {
      await Dialog.alert({ message: "请输入键名" })
      return
    }

    try {
      saving.setValue(true)
      await api.putKvValue(namespaceId, nextKey, value.value)
      if (keyInfo && keyInfo.name !== nextKey) {
        await api.deleteKvValue(namespaceId, keyInfo.name)
      }
      await onSaved()
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "保存 KV 失败" })
    } finally {
      saving.setValue(false)
    }
  }

  async function handleDelete() {
    if (!keyInfo) return
    const confirmed = await Dialog.confirm({
      title: "删除键值",
      message: `确定删除键 ${keyInfo.name} 吗？`,
      cancelLabel: "取消",
      confirmLabel: "删除",
    })
    if (!confirmed) return

    try {
      deleting.setValue(true)
      await api.deleteKvValue(namespaceId, keyInfo.name)
      await onSaved()
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "删除失败" })
    } finally {
      deleting.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={keyInfo ? "编辑 KV 键值" : "新建 KV 键值"}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [saving.value ? <ProgressView /> : <Button title={"保存"} action={handleSave} />],
          topBarTrailing: keyInfo ? [<Button title={deleting.value ? "删除中" : "删除"} action={handleDelete} />] : [],
        }}
      >
        <Section title={"Namespace"}>
          <Text>{namespaceTitle}</Text>
        </Section>
        <Section title={"键"}>
          <TextField title={"Key"} value={keyName} prompt={"例如: app:config"} />
        </Section>
        <Section title={"值"}>
          {loading.value ? (
            <ProgressView />
          ) : (
            <TextField title={"Value"} value={value} prompt={"输入文本值"} axis="vertical" />
          )}
        </Section>
      </List>
    </NavigationStack>
  )
}

function D1DatabasesView() {
  const dismiss = Navigation.useDismiss()
  const databases = useObservable<D1DatabaseInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      databases.setValue(await api.listD1Databases())
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 D1 数据库列表失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  if (loading.value) {
    return <ProgressView navigationTitle={"D1 数据库"} />
  }

  if (error.value) {
    return <ErrorState message={error.value} retry={fetchData} />
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"D1 数据库"}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
          topBarTrailing: [
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(
                  <D1DatabaseEditor
                    title={"新建 D1 数据库"}
                    confirmTitle={"创建"}
                    onSave={async (name: string, location: string) => {
                      await api.createD1Database(name, location)
                      await fetchData()
                    }}
                  />
                )
              }
            />,
          ],
        }}
        refreshable={fetchData}
      >
        {databases.value.length === 0 ? (
          <Section>
            <EmptyState icon={"cylinder.split.1x2"} title={"暂无 D1 数据库"} subtitle={"点击右上角 + 创建数据库"} />
          </Section>
        ) : (
          <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>点击数据库进入详情页，可执行 SQL 或删除数据库。</Text>}>
            {databases.value.map((database: D1DatabaseInfo) => (
              <Button
                key={database.uuid}
                action={() => Navigation.present(<D1DatabaseDetailView database={database} onUpdated={fetchData} />)}
                buttonStyle={"plain"}
              >
                <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                  <VStack alignment={"leading"} spacing={2}>
                    <Text>{database.name}</Text>
                    <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{database.uuid}</Text>
                  </VStack>
                  <Spacer />
                  <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                </HStack>
              </Button>
            ))}
          </Section>
        )}
      </List>
    </NavigationStack>
  )
}

function D1DatabaseEditor({
  title,
  confirmTitle,
  initialName = "",
  initialLocation = "",
  onSave,
}: {
  title: string
  confirmTitle: string
  initialName?: string
  initialLocation?: string
  onSave: (name: string, location: string) => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const name = useObservable<string>(initialName)
  const location = useObservable<string>(initialLocation)
  const saving = useObservable<boolean>(false)

  async function handleSave() {
    const nextName = name.value.trim()
    if (!nextName) {
      await Dialog.alert({ message: "请输入数据库名称" })
      return
    }

    try {
      saving.setValue(true)
      await onSave(nextName, location.value.trim())
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "保存失败" })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={title}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [saving.value ? <ProgressView /> : <Button title={confirmTitle} action={handleSave} />],
        }}
      >
        <Section title={"基础信息"}>
          <TextField title={"名称"} value={name} prompt={"例如: app-data"} />
          <TextField title={"Primary Location Hint"} value={location} prompt={"可选，例如: weur"} />
        </Section>
      </List>
    </NavigationStack>
  )
}

function D1DatabaseDetailView({
  database,
  onUpdated,
}: {
  database: D1DatabaseInfo
  onUpdated: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const detail = useObservable<D1DatabaseInfo>(database)
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchDetail() {
    try {
      loading.setValue(true)
      error.setValue(null)
      detail.setValue(await api.getD1Database(detail.value.uuid))
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 D1 详情失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchDetail()
  }, [])

  async function handleDelete() {
    const confirmed = await Dialog.confirm({
      title: "删除数据库",
      message: `确定删除 ${detail.value.name} 吗？此操作不可恢复。`,
      cancelLabel: "取消",
      confirmLabel: "删除",
    })
    if (!confirmed) return

    try {
      await api.deleteD1Database(detail.value.uuid)
      await onUpdated()
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "删除数据库失败" })
    }
  }

  if (loading.value) {
    return <ProgressView navigationTitle={detail.value.name} />
  }

  if (error.value) {
    return <ErrorState message={error.value} retry={fetchDetail} />
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={detail.value.name}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
        }}
        refreshable={fetchDetail}
      >
        <Section title={"数据库信息"}>
          <InfoRow label={"名称"} value={detail.value.name} />
          <InfoRow label={"UUID"} value={detail.value.uuid} />
          <InfoRow label={"创建时间"} value={formatDate(detail.value.created_at)} />
          <InfoRow label={"文件大小"} value={formatBytes(detail.value.file_size)} />
          <InfoRow label={"表数量"} value={typeof detail.value.num_tables === "number" ? String(detail.value.num_tables) : "-"} />
          <InfoRow label={"版本"} value={detail.value.version || "-"} />
        </Section>
        <Section title={"操作"}>
          <Button
            title={"执行 SQL"}
            action={() => Navigation.present(<D1QueryView database={detail.value} />)}
          />
          <Button
            title={"重命名"}
            action={() =>
              Navigation.present(
                <D1DatabaseEditor
                  title={"重命名 D1 数据库"}
                  confirmTitle={"保存"}
                  initialName={detail.value.name}
                  onSave={async (name: string) => {
                    await api.updateD1Database(detail.value.uuid, name)
                    detail.setValue({ ...detail.value, name })
                    await onUpdated()
                  }}
                />
              )
            }
          />
          <Button title={"删除数据库"} role={"destructive"} action={handleDelete} />
        </Section>
      </List>
    </NavigationStack>
  )
}

function D1QueryView({ database }: { database: D1DatabaseInfo }) {
  const dismiss = Navigation.useDismiss()
  const sql = useObservable<string>("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
  const running = useObservable<boolean>(false)
  const error = useObservable<string | null>(null)
  const results = useObservable<D1QueryResult[]>([])

  async function executeSql() {
    const query = sql.value.trim()
    if (!query) {
      await Dialog.alert({ message: "请输入 SQL" })
      return
    }

    try {
      running.setValue(true)
      error.setValue(null)
      results.setValue(await api.queryD1Database(database.uuid, query))
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "执行 SQL 失败")
    } finally {
      running.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={`${database.name} SQL`}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
          topBarTrailing: [running.value ? <ProgressView /> : <Button title={"执行"} action={executeSql} />],
        }}
      >
        <Section title={"SQL"}>
          <TextField title={"Statement"} value={sql} prompt={"输入 SQL"} axis="vertical" />
        </Section>
        {error.value ? (
          <Section title={"错误"}>
            <Text foregroundStyle={"red"}>{error.value}</Text>
          </Section>
        ) : null}
        <Section title={"结果"}>
          {results.value.length === 0 ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              执行后将在这里展示返回结果。
            </Text>
          ) : (
            results.value.map((result: D1QueryResult, index: number) => (
              <VStack key={index} alignment={"leading"} spacing={6} padding={{ vertical: 6 }}>
                <Text font={"subheadline"}>Result #{index + 1}</Text>
                <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                  {result.success === false ? "失败" : "成功"} / rows: {Array.isArray(result.results) ? result.results.length : 0}
                </Text>
                {result.meta ? (
                  <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
                    Meta: {stringifyJson(result.meta)}
                  </Text>
                ) : null}
                <Text font={"caption"}>{stringifyJson(result.results || [])}</Text>
              </VStack>
            ))
          )}
        </Section>
      </List>
    </NavigationStack>
  )
}

function R2BucketsView() {
  const dismiss = Navigation.useDismiss()
  const buckets = useObservable<R2BucketInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      buckets.setValue(await api.listR2Buckets())
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 R2 Bucket 列表失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  if (loading.value) {
    return <ProgressView navigationTitle={"R2 对象存储"} />
  }

  if (error.value) {
    return <ErrorState message={error.value} retry={fetchData} />
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"R2 对象存储"}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
          topBarTrailing: [
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(
                  <R2BucketEditor
                    onSave={async (name: string, location: string) => {
                      await api.createR2Bucket(name, location)
                      await fetchData()
                    }}
                  />
                )
              }
            />,
          ],
        }}
        refreshable={fetchData}
      >
        {buckets.value.length === 0 ? (
          <Section>
            <EmptyState icon={"externaldrive.connected.to.line.below"} title={"暂无 R2 Bucket"} subtitle={"点击右上角 + 创建 Bucket"} />
          </Section>
        ) : (
          <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>当前版本提供 Bucket 基础管理，暂未加入对象级编辑。</Text>}>
            {buckets.value.map((bucket: R2BucketInfo) => (
              <Button
                key={bucket.name}
                action={() => Navigation.present(<R2BucketDetailView bucket={bucket} onUpdated={fetchData} />)}
                buttonStyle={"plain"}
              >
                <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                  <VStack alignment={"leading"} spacing={2}>
                    <Text>{bucket.name}</Text>
                    <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                      创建于: {formatDate(bucket.creation_date)}
                    </Text>
                  </VStack>
                  <Spacer />
                  <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                </HStack>
              </Button>
            ))}
          </Section>
        )}
      </List>
    </NavigationStack>
  )
}

function R2BucketEditor({
  onSave,
}: {
  onSave: (name: string, location: string) => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const name = useObservable<string>("")
  const location = useObservable<string>("")
  const saving = useObservable<boolean>(false)

  async function handleSave() {
    const nextName = name.value.trim()
    if (!nextName) {
      await Dialog.alert({ message: "请输入 Bucket 名称" })
      return
    }

    try {
      saving.setValue(true)
      await onSave(nextName, location.value.trim())
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "创建 Bucket 失败" })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"新建 R2 Bucket"}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [saving.value ? <ProgressView /> : <Button title={"创建"} action={handleSave} />],
        }}
      >
        <Section title={"基础信息"}>
          <TextField title={"名称"} value={name} prompt={"例如: static-assets"} />
          <TextField title={"Location"} value={location} prompt={"可选，例如: APAC"} />
        </Section>
      </List>
    </NavigationStack>
  )
}

function R2BucketDetailView({
  bucket,
  onUpdated,
}: {
  bucket: R2BucketInfo
  onUpdated: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const detail = useObservable<R2BucketInfo>(bucket)
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchDetail() {
    try {
      loading.setValue(true)
      error.setValue(null)
      detail.setValue(await api.getR2Bucket(detail.value.name))
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 R2 Bucket 详情失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchDetail()
  }, [])

  async function handleDelete() {
    const confirmed = await Dialog.confirm({
      title: "删除 Bucket",
      message: `确定删除 ${detail.value.name} 吗？请先确保 Bucket 已清空。`,
      cancelLabel: "取消",
      confirmLabel: "删除",
    })
    if (!confirmed) return

    try {
      await api.deleteR2Bucket(detail.value.name)
      await onUpdated()
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "删除 Bucket 失败" })
    }
  }

  if (loading.value) {
    return <ProgressView navigationTitle={detail.value.name} />
  }

  if (error.value) {
    return <ErrorState message={error.value} retry={fetchDetail} />
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={detail.value.name}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
        }}
        refreshable={fetchDetail}
      >
        <Section title={"Bucket 信息"}>
          <InfoRow label={"名称"} value={detail.value.name} />
          <InfoRow label={"创建时间"} value={formatDate(detail.value.creation_date)} />
          <InfoRow label={"Location"} value={detail.value.location || "-"} />
          <InfoRow label={"Storage Class"} value={detail.value.storage_class || "-"} />
          <InfoRow label={"Jurisdiction"} value={detail.value.jurisdiction || "-"} />
        </Section>
        <Section title={"操作"}>
          <Button title={"删除 Bucket"} role={"destructive"} action={handleDelete} />
        </Section>
      </List>
    </NavigationStack>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <HStack padding={{ vertical: 4 }}>
      <Text font={"subheadline"}>{label}</Text>
      <Spacer />
      <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{value}</Text>
    </HStack>
  )
}
