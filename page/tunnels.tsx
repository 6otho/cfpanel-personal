import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Picker,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  useEffect,
  useObservable,
} from "scripting"
import { api, TunnelConfigurationInfo, TunnelConnectionInfo, TunnelInfo } from "../util/api"

type TunnelRouteServiceType = "http" | "https" | "tcp" | "ssh" | "unix" | "raw"

interface TunnelRouteItem {
  hostname: string
  path: string
  serviceType: TunnelRouteServiceType
  target: string
  rawService: string
  source?: Record<string, unknown>
}

function formatDate(value?: string): string {
  if (!value) return "-"
  try {
    return new Date(value).toLocaleString("zh-CN")
  } catch {
    return value
  }
}

function stringifyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

function statusLabel(tunnel: TunnelInfo): string {
  if (tunnel.status) return tunnel.status
  if (Array.isArray(tunnel.connections) && tunnel.connections.length > 0) return "healthy"
  return "inactive"
}

function statusForeground(status: string): "green" | "orange" | "secondaryLabel" {
  if (status === "healthy" || status === "active") return "green"
  if (status === "degraded" || status === "down") return "orange"
  return "secondaryLabel"
}

export function View() {
  const dismiss = Navigation.useDismiss()
  const tunnels = useObservable<TunnelInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      tunnels.setValue(await api.listTunnels())
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 Tunnel 列表失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const toolbar = {
    topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
  }

  if (loading.value) {
    return <ProgressView navigationTitle={"Tunnels 管理"} toolbar={toolbar} />
  }

  if (error.value) {
    return (
      <NavigationStack>
        <VStack padding={20} spacing={10}>
          <Text foregroundStyle={"red"}>{error.value}</Text>
          <Button title={"重试"} action={fetchData} />
        </VStack>
      </NavigationStack>
    )
  }

  return (
    <NavigationStack>
      <List navigationTitle={"Tunnels 管理"} toolbar={toolbar} refreshable={fetchData}>
        {tunnels.value.length === 0 ? (
          <Section>
            <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
              <Image systemName={"point.3.connected.trianglepath.dotted"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
              <Text foregroundStyle={"secondaryLabel"}>当前账号下暂无 Tunnel</Text>
            </VStack>
          </Section>
        ) : (
          <Section>
            {tunnels.value.map((tunnel: TunnelInfo) => {
              const status = statusLabel(tunnel)
              return (
                <Button
                  key={tunnel.id}
                  action={() => Navigation.present(<TunnelDetailView tunnel={tunnel} onUpdated={fetchData} />)}
                  buttonStyle={"plain"}
                >
                  <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                    <VStack alignment={"leading"} spacing={2}>
                      <HStack spacing={6}>
                        <Text>{tunnel.name}</Text>
                        <Text font={"caption2"} foregroundStyle={statusForeground(status)}>{status}</Text>
                      </HStack>
                      <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{tunnel.id}</Text>
                      <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
                        {tunnel.remote_config ? "远程配置" : "本地配置"} / 连接数: {tunnel.connections?.length || 0}
                      </Text>
                    </VStack>
                    <Spacer />
                    <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                  </HStack>
                </Button>
              )
            })}
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              支持查看详情、重命名、删除，以及远程配置 Tunnel 的 JSON 配置编辑。
            </Text>
          </Section>
        )}
      </List>
    </NavigationStack>
  )
}

function TunnelDetailView({
  tunnel,
  onUpdated,
}: {
  tunnel: TunnelInfo
  onUpdated: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const detail = useObservable<TunnelInfo>(tunnel)
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchDetail() {
    try {
      loading.setValue(true)
      error.setValue(null)
      detail.setValue(await api.getTunnel(detail.value.id))
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 Tunnel 详情失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchDetail()
  }, [])

  async function handleDelete() {
    const confirmed = await Dialog.confirm({
      title: "删除 Tunnel",
      message: `确定删除 ${detail.value.name} 吗？这会同时移除该 Tunnel 的连接与发布配置。`,
      cancelLabel: "取消",
      confirmLabel: "继续",
    })
    if (!confirmed) return

    const finalConfirmed = await Dialog.confirm({
      title: "最终确认",
      message: `请再次确认删除 Tunnel：${detail.value.name}`,
      cancelLabel: "取消",
      confirmLabel: "确认删除",
    })
    if (!finalConfirmed) return

    try {
      await api.deleteTunnel(detail.value.id)
      await onUpdated()
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "删除 Tunnel 失败" })
    }
  }

  if (loading.value) {
    return <ProgressView navigationTitle={detail.value.name} />
  }

  if (error.value) {
    return (
      <NavigationStack>
        <VStack padding={20} spacing={10}>
          <Text foregroundStyle={"red"}>{error.value}</Text>
          <Button title={"重试"} action={fetchDetail} />
        </VStack>
      </NavigationStack>
    )
  }

  const status = statusLabel(detail.value)

  return (
    <NavigationStack>
      <List
        navigationTitle={detail.value.name}
        toolbar={{
          topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
        }}
        refreshable={fetchDetail}
      >
        <Section title={"基础信息"}>
          <InfoRow label={"名称"} value={detail.value.name} />
          <InfoRow label={"Tunnel ID"} value={detail.value.id} />
          <InfoRow label={"状态"} value={status} color={statusForeground(status)} />
          <InfoRow label={"创建时间"} value={formatDate(detail.value.created_at)} />
          <InfoRow label={"配置来源"} value={detail.value.config_src || (detail.value.remote_config ? "cloudflare" : "local")} />
          <InfoRow label={"远程配置"} value={detail.value.remote_config ? "是" : "否"} />
        </Section>
        <Section title={"操作"}>
          <Button
            title={"重命名 Tunnel"}
            action={() =>
              Navigation.present(
                <TunnelNameEditor
                  tunnel={detail.value}
                  onSaved={async (updated: TunnelInfo) => {
                    detail.setValue(updated)
                    await onUpdated()
                  }}
                />
              )
            }
          />
          <Button
            title={detail.value.remote_config ? "编辑域名与服务" : "查看域名与服务"}
            action={() =>
              Navigation.present(
                <TunnelConfigurationView
                  tunnel={detail.value}
                  editable={!!detail.value.remote_config}
                />
              )
            }
          />
          <Button
            title={"高级 JSON 配置"}
            action={() =>
              Navigation.present(
                <TunnelAdvancedConfigurationView
                  tunnel={detail.value}
                  editable={!!detail.value.remote_config}
                />
              )
            }
          />
          <Button title={"删除 Tunnel"} role={"destructive"} action={handleDelete} />
        </Section>
        <Section title={"连接"}>
          {detail.value.connections && detail.value.connections.length > 0 ? (
            detail.value.connections.map((connection: TunnelConnectionInfo, index: number) => (
              <VStack key={`${connection.id || "conn"}-${index}`} alignment={"leading"} spacing={4} padding={{ vertical: 6 }}>
                <HStack>
                  <Text font={"subheadline"}>{connection.colo_name || "未知节点"}</Text>
                  <Spacer />
                  <Text font={"caption"} foregroundStyle={connection.is_pending_reconnect ? "orange" : "green"}>
                    {connection.is_pending_reconnect ? "reconnecting" : "connected"}
                  </Text>
                </HStack>
                <Text font={"caption"} foregroundStyle={"secondaryLabel"}>连接时间: {formatDate(connection.opened_at)}</Text>
                <Text font={"caption"} foregroundStyle={"secondaryLabel"}>Origin IP: {connection.origin_ip || "-"}</Text>
                <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>Client ID: {connection.client_id || "-"}</Text>
                <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>Version: {connection.version || "-"}</Text>
              </VStack>
            ))
          ) : (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>当前没有活动连接。</Text>
          )}
        </Section>
      </List>
    </NavigationStack>
  )
}

function TunnelNameEditor({
  tunnel,
  onSaved,
}: {
  tunnel: TunnelInfo
  onSaved: (tunnel: TunnelInfo) => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const name = useObservable<string>(tunnel.name)
  const saving = useObservable<boolean>(false)

  async function handleSave() {
    const nextName = name.value.trim()
    if (!nextName) {
      await Dialog.alert({ message: "请输入 Tunnel 名称" })
      return
    }

    try {
      saving.setValue(true)
      const updated = await api.updateTunnel(tunnel.id, { name: nextName })
      await onSaved(updated)
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "更新 Tunnel 失败" })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"重命名 Tunnel"}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: [saving.value ? <ProgressView /> : <Button title={"保存"} action={handleSave} />],
        }}
      >
        <Section>
          <TextField title={"名称"} value={name} prompt={"输入 Tunnel 名称"} />
        </Section>
      </List>
    </NavigationStack>
  )
}

function TunnelConfigurationView({
  tunnel,
  editable,
}: {
  tunnel: TunnelInfo
  editable: boolean
}) {
  const dismiss = Navigation.useDismiss()
  const loading = useObservable<boolean>(true)
  const saving = useObservable<boolean>(false)
  const error = useObservable<string | null>(null)
  const configuration = useObservable<TunnelConfigurationInfo | null>(null)
  const routes = useObservable<TunnelRouteItem[]>([])
  const fallbackService = useObservable<string>("http_status:404")
  const fallbackSource = useObservable<Record<string, unknown>>({})

  async function fetchConfiguration() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const result = await api.getTunnelConfiguration(tunnel.id)
      configuration.setValue(result)
      const parsed = parseTunnelRoutes(result.config || {})
      routes.setValue(parsed.routes)
      fallbackService.setValue(parsed.fallbackService)
      fallbackSource.setValue(parsed.fallbackSource)
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 Tunnel 配置失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchConfiguration()
  }, [])

  async function handleSave() {
    if (!editable) return

    try {
      saving.setValue(true)
      const updatedConfig = buildTunnelConfig(
        configuration.value?.config || {},
        routes.value,
        fallbackService.value,
        fallbackSource.value
      )
      const updated = await api.updateTunnelConfiguration(tunnel.id, updatedConfig)
      configuration.setValue(updated)
      const parsed = parseTunnelRoutes(updated.config || {})
      routes.setValue(parsed.routes)
      fallbackService.setValue(parsed.fallbackService)
      fallbackSource.setValue(parsed.fallbackSource)
      await Dialog.alert({ message: "Tunnel 配置已保存" })
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "保存 Tunnel 配置失败" })
    } finally {
      saving.setValue(false)
    }
  }

  const toolbar = {
    topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
    topBarTrailing: editable
      ? [saving.value ? <ProgressView /> : <Button title={"保存"} action={handleSave} />]
      : [],
  }

  if (loading.value) {
    return <ProgressView navigationTitle={"域名与服务"} toolbar={toolbar} />
  }

  return (
    <NavigationStack>
      <List navigationTitle={"域名与服务"} toolbar={toolbar} refreshable={fetchConfiguration}>
        <Section title={"配置状态"}>
          <InfoRow label={"Tunnel"} value={tunnel.name} />
          <InfoRow label={"可编辑"} value={editable ? "是" : "否"} />
          <InfoRow label={"Source"} value={configuration.value?.source || "-"} />
          <InfoRow label={"Version"} value={typeof configuration.value?.version === "number" ? String(configuration.value?.version) : "-"} />
          {!editable ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              当前 Tunnel 不是远程配置模式，通常只能查看配置，无法通过 API 保存。
            </Text>
          ) : null}
        </Section>
        <Section title={"已发布域名"}>
          {routes.value.length === 0 ? (
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              当前没有配置公开域名。你可以新增一条 hostname 到 service 的路由。
            </Text>
          ) : (
            routes.value.map((route: TunnelRouteItem, index: number) => (
              <Button
                key={`${route.hostname}-${index}`}
                action={async () => {
                  const actionIndex = await Dialog.actionSheet({
                    title: route.hostname || "未命名规则",
                    message: describeRoute(route),
                    actions: editable
                      ? [{ label: "编辑" }, { label: "删除", destructive: true }]
                      : [{ label: "查看详情" }],
                  })

                  if (actionIndex === 0) {
                    Navigation.present(
                      <TunnelRouteEditor
                        title={editable ? "编辑域名路由" : "域名路由详情"}
                        initialRoute={route}
                        editable={editable}
                        onSave={(nextRoute: TunnelRouteItem) => {
                          const nextRoutes = [...routes.value]
                          nextRoutes[index] = nextRoute
                          routes.setValue(nextRoutes)
                        }}
                      />
                    )
                    return
                  }

                  if (editable && actionIndex === 1) {
                    const confirmed = await Dialog.confirm({
                      title: "删除发布规则",
                      message: `确定删除 ${route.hostname} 这条路由吗？`,
                      cancelLabel: "取消",
                      confirmLabel: "删除",
                    })
                    if (!confirmed) return
                    routes.setValue(routes.value.filter((_: TunnelRouteItem, currentIndex: number) => currentIndex !== index))
                  }
                }}
                buttonStyle={"plain"}
              >
                <HStack padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                  <VStack alignment={"leading"} spacing={2}>
                    <Text>{route.hostname || "未命名规则"}</Text>
                    <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{buildRouteService(route)}</Text>
                    {route.path ? (
                      <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>Path: {route.path}</Text>
                    ) : null}
                  </VStack>
                  <Spacer />
                  <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
                </HStack>
              </Button>
            ))
          )}
          {editable ? (
            <Button
              title={"新增域名路由"}
              action={() =>
                Navigation.present(
                  <TunnelRouteEditor
                    title={"新增域名路由"}
                    editable={true}
                    onSave={(nextRoute: TunnelRouteItem) => {
                      routes.setValue([...routes.value, nextRoute])
                    }}
                  />
                )
              }
            />
          ) : null}
        </Section>
        <Section title={"回退服务"}>
          {editable ? (
            <VStack alignment={"leading"} spacing={8}>
              <Picker
                title={"常用回退"}
                value={fallbackService.value}
                onChanged={(value: string) => fallbackService.setValue(value)}
                pickerStyle={"menu"}
              >
                <Text tag={"http_status:404"}>http_status:404</Text>
                <Text tag={"http_status:500"}>http_status:500</Text>
                <Text tag={"hello_world"}>hello_world</Text>
                <Text tag={"bastion"}>bastion</Text>
              </Picker>
              <TextField title={"Fallback Service"} value={fallbackService} prompt={"例如: http_status:404"} />
            </VStack>
          ) : (
            <Text>{fallbackService.value || "http_status:404"}</Text>
          )}
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            这是最后一条兜底规则，通常建议保持 `http_status:404`。
          </Text>
        </Section>
        {error.value ? (
          <Section title={"错误"}>
            <Text foregroundStyle={"red"}>{error.value}</Text>
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}

function TunnelAdvancedConfigurationView({
  tunnel,
  editable,
}: {
  tunnel: TunnelInfo
  editable: boolean
}) {
  const dismiss = Navigation.useDismiss()
  const loading = useObservable<boolean>(true)
  const saving = useObservable<boolean>(false)
  const error = useObservable<string | null>(null)
  const configuration = useObservable<TunnelConfigurationInfo | null>(null)
  const editor = useObservable<string>("")

  async function fetchConfiguration() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const result = await api.getTunnelConfiguration(tunnel.id)
      configuration.setValue(result)
      editor.setValue(stringifyJson(result.config || {}))
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "读取 Tunnel 配置失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchConfiguration()
  }, [])

  async function handleSave() {
    if (!editable) return

    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(editor.value || "{}") as Record<string, unknown>
    } catch {
      await Dialog.alert({ message: "配置 JSON 格式无效" })
      return
    }

    try {
      saving.setValue(true)
      const updated = await api.updateTunnelConfiguration(tunnel.id, parsed)
      configuration.setValue(updated)
      editor.setValue(stringifyJson(updated.config || {}))
      await Dialog.alert({ message: "Tunnel 配置已保存" })
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "保存 Tunnel 配置失败" })
    } finally {
      saving.setValue(false)
    }
  }

  const toolbar = {
    topBarLeading: [<Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />],
    topBarTrailing: editable
      ? [saving.value ? <ProgressView /> : <Button title={"保存"} action={handleSave} />]
      : [],
  }

  if (loading.value) {
    return <ProgressView navigationTitle={"高级 JSON"} toolbar={toolbar} />
  }

  return (
    <NavigationStack>
      <List navigationTitle={"高级 JSON"} toolbar={toolbar} refreshable={fetchConfiguration}>
        <Section title={"配置状态"}>
          <InfoRow label={"Tunnel"} value={tunnel.name} />
          <InfoRow label={"可编辑"} value={editable ? "是" : "否"} />
          <InfoRow label={"Source"} value={configuration.value?.source || "-"} />
          <InfoRow label={"Version"} value={typeof configuration.value?.version === "number" ? String(configuration.value?.version) : "-"} />
        </Section>
        {error.value ? (
          <Section title={"错误"}>
            <Text foregroundStyle={"red"}>{error.value}</Text>
          </Section>
        ) : null}
        <Section title={"配置 JSON"}>
          <TextField title={"Config"} value={editor} prompt={"Tunnel config JSON"} axis="vertical" />
        </Section>
      </List>
    </NavigationStack>
  )
}

function TunnelRouteEditor({
  title,
  initialRoute,
  editable,
  onSave,
}: {
  title: string
  initialRoute?: TunnelRouteItem
  editable: boolean
  onSave: (route: TunnelRouteItem) => void
}) {
  const dismiss = Navigation.useDismiss()
  const hostname = useObservable<string>(initialRoute?.hostname || "")
  const path = useObservable<string>(initialRoute?.path || "")
  const serviceType = useObservable<TunnelRouteServiceType>(initialRoute?.serviceType || "http")
  const parsedTarget = splitTargetValue(initialRoute?.target || "", initialRoute?.serviceType || "http")
  const origin = useObservable<string>(joinOriginValue(parsedTarget.address, parsedTarget.port, initialRoute?.serviceType || "http"))
  const rawService = useObservable<string>(initialRoute?.rawService || "")

  useEffect(() => {
    if (serviceType.value === "raw") return
    if (serviceType.value === "unix") {
      if (!origin.value.trim()) {
        origin.setValue("/var/run/app.sock")
      }
      return
    }

    if (!origin.value.trim()) {
      origin.setValue(joinOriginValue("127.0.0.1", defaultPortForService(serviceType.value), serviceType.value))
    }
  }, [serviceType.value])

  function handleSave() {
    if (!editable) {
      dismiss()
      return
    }

    const nextHostname = hostname.value.trim()
    if (!nextHostname) {
      Dialog.alert({ message: "请输入公网域名" })
      return
    }

    const nextTarget = buildTargetValueFromOrigin(serviceType.value, origin.value)

    if (serviceType.value !== "raw" && !nextTarget) {
      Dialog.alert({ message: serviceType.value === "unix" ? "请输入 Socket 路径" : "请输入源站地址和端口" })
      return
    }

    if (serviceType.value === "raw" && !rawService.value.trim()) {
      Dialog.alert({ message: "请输入完整 Service" })
      return
    }

    onSave({
      hostname: nextHostname,
      path: path.value.trim(),
      serviceType: serviceType.value,
      target: nextTarget,
      rawService: rawService.value.trim(),
      source: initialRoute?.source || {},
    })
    dismiss()
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={title}
        toolbar={{
          cancellationAction: [<Button title={"取消"} action={dismiss} />],
          confirmationAction: editable ? [<Button title={"保存"} action={handleSave} />] : [],
        }}
      >
        <Section title={"公网入口"}>
          <TextField title={"Hostname"} value={hostname} prompt={"例如: app.example.com"} />
          <TextField title={"Path"} value={path} prompt={"可选，例如: /api/*"} />
        </Section>
        <Section title={"源站服务"}>
          <Picker
            title={"服务类型"}
            value={serviceType.value}
            onChanged={(value: string) => serviceType.setValue(value as TunnelRouteServiceType)}
            pickerStyle={"menu"}
          >
            <Text tag={"http"}>HTTP</Text>
            <Text tag={"https"}>HTTPS</Text>
            <Text tag={"tcp"}>TCP</Text>
            <Text tag={"ssh"}>SSH</Text>
            <Text tag={"unix"}>Unix Socket</Text>
            <Text tag={"raw"}>Raw Service</Text>
          </Picker>
          {serviceType.value === "raw" ? (
            <TextField title={"Service"} value={rawService} prompt={"例如: http_status:404"} />
          ) : serviceType.value === "unix" ? (
            <TextField title={"Socket Path"} value={origin} prompt={"例如: /var/run/app.sock"} />
          ) : (
            <TextField
              title={"原站地址"}
              value={origin}
              prompt={originPrompt(serviceType.value)}
            />
          )}
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            {describeServiceType(serviceType.value)}
          </Text>
          {serviceType.value !== "raw" ? (
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
              预览: {serviceType.value}://{buildTargetValueFromOrigin(serviceType.value, origin.value) || "未完成"}
            </Text>
          ) : null}
        </Section>
      </List>
    </NavigationStack>
  )
}

function InfoRow({
  label,
  value,
  color,
}: {
  label: string
  value: string
  color?: "green" | "orange" | "secondaryLabel"
}) {
  return (
    <HStack padding={{ vertical: 4 }}>
      <Text font={"subheadline"}>{label}</Text>
      <Spacer />
      <Text font={"caption"} foregroundStyle={color || "secondaryLabel"}>{value}</Text>
    </HStack>
  )
}

function parseTunnelRoutes(config: unknown): {
  routes: TunnelRouteItem[]
  fallbackService: string
  fallbackSource: Record<string, unknown>
} {
  const source = config && typeof config === "object" ? config as Record<string, unknown> : {}
  const ingress = Array.isArray(source.ingress) ? source.ingress : []
  const routes: TunnelRouteItem[] = []
  let fallbackService = "http_status:404"
  let fallbackSource: Record<string, unknown> = {}

  ingress.forEach((entry: unknown) => {
    if (!entry || typeof entry !== "object") return
    const rule = entry as Record<string, unknown>
    const hostname = typeof rule.hostname === "string" ? rule.hostname.trim() : ""
    const path = typeof rule.path === "string" ? rule.path.trim() : ""
    const service = typeof rule.service === "string" ? rule.service.trim() : ""
    if (!service) return

    if (hostname || path) {
      const parsed = parseServiceValue(service)
      routes.push({
        hostname,
        path,
        serviceType: parsed.serviceType,
        target: parsed.target,
        rawService: parsed.rawService,
        source: { ...rule },
      })
      return
    }

    fallbackService = service
    fallbackSource = { ...rule }
  })

  return { routes, fallbackService, fallbackSource }
}

function parseServiceValue(service: string): {
  serviceType: TunnelRouteServiceType
  target: string
  rawService: string
} {
  const normalized = service.trim()
  const protocols: Array<{ prefix: string; type: TunnelRouteServiceType }> = [
    { prefix: "http://", type: "http" },
    { prefix: "https://", type: "https" },
    { prefix: "tcp://", type: "tcp" },
    { prefix: "ssh://", type: "ssh" },
    { prefix: "unix://", type: "unix" },
  ]

  for (const protocol of protocols) {
    if (normalized.startsWith(protocol.prefix)) {
      return {
        serviceType: protocol.type,
        target: normalized.slice(protocol.prefix.length),
        rawService: normalized,
      }
    }
  }

  return {
    serviceType: "raw",
    target: "",
    rawService: normalized,
  }
}

function buildRouteService(route: TunnelRouteItem): string {
  if (route.serviceType === "raw") {
    return route.rawService.trim()
  }
  return `${route.serviceType}://${route.target.trim()}`
}

function defaultPortForService(type: TunnelRouteServiceType): string {
  if (type === "http") return "80"
  if (type === "https") return "443"
  if (type === "tcp") return "3000"
  if (type === "ssh") return "22"
  return ""
}

function joinOriginValue(address: string, port: string, type: TunnelRouteServiceType): string {
  const trimmedAddress = address.trim()
  const trimmedPort = port.trim()
  if (!trimmedAddress) return ""
  if (type === "unix") return trimmedAddress
  return trimmedPort ? `${trimmedAddress}:${trimmedPort}` : trimmedAddress
}

function splitTargetValue(target: string, type: TunnelRouteServiceType): { address: string; port: string } {
  const normalized = target.trim()
  if (!normalized) {
    return {
      address: type === "unix" ? "/var/run/app.sock" : "127.0.0.1",
      port: defaultPortForService(type),
    }
  }

  if (type === "unix") {
    return { address: normalized, port: "" }
  }

  const lastColon = normalized.lastIndexOf(":")
  if (lastColon > 0 && lastColon < normalized.length - 1 && !normalized.includes("]")) {
    const address = normalized.slice(0, lastColon)
    const port = normalized.slice(lastColon + 1)
    if (/^\d+$/.test(port)) {
      return { address, port }
    }
  }

  return { address: normalized, port: defaultPortForService(type) }
}

function buildTargetValue(type: TunnelRouteServiceType, address: string, port: string): string {
  const trimmedAddress = address.trim()
  const trimmedPort = port.trim()
  if (!trimmedAddress) return ""
  if (type === "unix") return trimmedAddress
  if (!trimmedPort) return ""
  return `${trimmedAddress}:${trimmedPort}`
}

function buildTargetValueFromOrigin(type: TunnelRouteServiceType, origin: string): string {
  const trimmedOrigin = origin.trim()
  if (!trimmedOrigin) return ""
  if (type === "unix") return trimmedOrigin

  const { address, port } = splitTargetValue(trimmedOrigin, type)
  return buildTargetValue(type, address, port)
}

function buildTunnelConfig(
  baseConfig: Record<string, unknown>,
  routes: TunnelRouteItem[],
  fallbackService: string,
  fallbackSource: Record<string, unknown>
): Record<string, unknown> {
  const nextConfig = { ...baseConfig }
  const ingress = routes
    .map((route: TunnelRouteItem) => {
      const source = { ...(route.source || {}) }
      source.hostname = route.hostname.trim()
      if (route.path.trim()) {
        source.path = route.path.trim()
      } else {
        delete source.path
      }
      source.service = buildRouteService(route)
      return source
    })
    .filter((item: Record<string, unknown>) => typeof item.hostname === "string" && (item.hostname as string).trim())

  const fallbackRule = { ...(fallbackSource || {}) }
  delete fallbackRule.hostname
  delete fallbackRule.path
  fallbackRule.service = fallbackService.trim() || "http_status:404"
  ingress.push(fallbackRule)

  nextConfig.ingress = ingress
  return nextConfig
}

function describeRoute(route: TunnelRouteItem): string {
  return [route.hostname, route.path ? `Path: ${route.path}` : "", buildRouteService(route)]
    .filter(Boolean)
    .join("\n")
}

function servicePrompt(type: TunnelRouteServiceType): string {
  if (type === "http" || type === "https") return "例如: 127.0.0.1:8080 或 localhost:3000"
  if (type === "tcp") return "例如: 127.0.0.1:3306"
  if (type === "ssh") return "例如: 127.0.0.1:22"
  if (type === "unix") return "例如: /var/run/app.sock"
  return "输入完整 Service"
}

function originPrompt(type: TunnelRouteServiceType): string {
  if (type === "http") return "例如: 127.0.0.1:8080"
  if (type === "https") return "例如: 127.0.0.1:443"
  if (type === "tcp") return "例如: 127.0.0.1:3306"
  if (type === "ssh") return "例如: 127.0.0.1:22"
  if (type === "unix") return "例如: /var/run/app.sock"
  return "输入源站地址"
}

function describeServiceType(type: TunnelRouteServiceType): string {
  if (type === "http") return "适合网站或 HTTP API。只填写源站地址，系统会自动生成 http:// 前缀。"
  if (type === "https") return "适合源站本身启用了 HTTPS 的场景。"
  if (type === "tcp") return "适合数据库、内网 TCP 服务等场景。"
  if (type === "ssh") return "适合 SSH 堡垒机或远程主机。"
  if (type === "unix") return "适合映射到本机 Unix Socket。"
  return "高级模式，直接填写 Cloudflare Tunnel service 字段原文。"
}
