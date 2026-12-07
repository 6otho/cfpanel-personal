import { EditValue, ProjectAction } from "./worker-triggers"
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
import { api, CustomDomainInfo, ZoneInfo } from "../util/api"
import { yellow } from "../util/const"
import { matchZoneForHostname, normalizeHostname, validateHostname } from "../util/domain"

export function View({ name, isPages }: { name: string; isPages: boolean }) {
  const dismiss = Navigation.useDismiss()
  const domains = useObservable<CustomDomainInfo[]>([])
  const zones = useObservable<ZoneInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  const routes = useObservable<{ id: string; pattern: string; zone_id: string }[]>([])
  const routeLoading = useObservable(!isPages)
  const routeError = useObservable("")

  async function fetchData(): Promise<void> {
    loading.setValue(true)
    error.setValue(null)
    routeLoading.setValue(!isPages)
    routeError.setValue("")
    const domainsTask = api.getCustomDomains(name, isPages)
      .then((list) => domains.setValue(list))
      .catch((e) => error.setValue(e instanceof Error ? e.message : "获取自定义域名失败"))
      .finally(() => loading.setValue(false))
    const zonesTask = api.getZones().then(async (list) => {
      zones.setValue(list)
      if (isPages) return
      const result = await api.getWorkerDomainRoutes(name, list)
      routes.setValue(result.routes)
      if (result.failed) routeError.setValue(`${result.failed} 个站点的路由读取失败，请检查 Workers Routes 读取权限。`)
      else if (!list.length) routeError.setValue("当前令牌看不到可查询的站点，请检查 Zone 读取权限。")
    }).catch((e) => {
      zones.setValue([])
      if (!isPages) routeError.setValue(e instanceof Error ? e.message : "无法读取站点路由")
    }).finally(() => routeLoading.setValue(false))
    await Promise.all([domainsTask, zonesTask])
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <NavigationStack>
      <DomainListView
        name={name}
        isPages={isPages}
        domains={domains}
        zones={zones}
        loading={loading}
        error={error}
        fetchData={fetchData}
        routes={routes}
        routeLoading={routeLoading}
        routeError={routeError}
        navigationTitle={"自定义域名"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button
              title={"绑定"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(
                  <DomainBinder
                    name={name}
                    isPages={isPages}
                    zones={zones.value}
                    onBound={fetchData}
                  />
                )
              }
            />,
          ],
        }}
      />
    </NavigationStack>
  )
}

function DomainListView({
  name,
  isPages,
  domains,
  loading,
  error,
  fetchData,
  routes, routeLoading, routeError,
}: {
  name: string
  isPages: boolean
  domains: { value: CustomDomainInfo[] }
  zones: { value: ZoneInfo[] }
  loading: { value: boolean }
  error: { value: string | null }
  fetchData: () => Promise<void>
  routes: { value: { id: string; pattern: string; zone_id: string }[] }
  routeLoading: { value: boolean }
  routeError: { value: string }
}) {
  return (
    <List refreshable={fetchData}>
      {loading.value ? <Section title={"自定义域名"}><ProgressView /></Section> : error.value ? (
        <Section title={"自定义域名"}>
          <Text foregroundStyle={"red"}>{error.value}</Text>
          <Button title={"重试"} action={fetchData} />
        </Section>
      ) : domains.value.length === 0 ? (
        <Section>
          <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity" }}>
            <Image systemName={"globe"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
            <Text foregroundStyle={"secondaryLabel"}>还没有绑定自定义域名</Text>
          </VStack>
        </Section>
      ) : (
        <Section title={`已绑定 (${domains.value.length})`}>
          {domains.value.map((domain: CustomDomainInfo) => (
            <DomainRow
              key={domain.id || domain.hostname}
              name={name}
              domain={domain}
              onRefresh={fetchData}
            />
          ))}
        </Section>
      )}

      {!isPages ? (
        <Section title={`Worker 路由 (${routes.value.length})`}>
          {routeLoading.value ? <ProgressView /> : null}
          {routeError.value ? <Text foregroundStyle={"secondaryLabel"}>{routeError.value}</Text> : null}
          {!routeLoading.value && !routeError.value && !routes.value.length ? <Text>没有绑定路由</Text> : null}
          {routes.value.map((route) => (
            <ProjectAction navigation key={`${route.zone_id}:${route.id}`} title={route.pattern} systemImage={"pencil"} action={() =>
              Navigation.present(<EditValue title="编辑 Worker 路由" hint="修改后会影响哪些请求进入此 Worker。只能编辑当前站点下的路由。" initial={route.pattern} onSave={async (pattern) => {
                if (/\s/.test(pattern)) throw new Error("路由不能包含空白字符")
                await api.updateWorkerDomainRoute(name, route, pattern)
                void fetchData()
              }} />)
            } />
          ))}
        </Section>
      ) : null}

      <Section
        header={<Text>说明</Text>}
        footer={
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            {isPages
              ? "Pages 自定义域名需要域名已托管在 Cloudflare（或按提示自行添加 CNAME）。绑定后证书签发需要几分钟，状态会从 pending 变为 active。"
              : "Worker 自定义域名会自动创建所需 DNS 记录并签发证书，域名必须属于当前账号下的某个站点。通配符请改用 Routes。"}
          </Text>
        }
      >
        <HStack>
          <Text>项目</Text>
          <Spacer />
          <Text foregroundStyle={"secondaryLabel"}>{name}</Text>
        </HStack>
      </Section>
    </List>
  )
}

function DomainRow({
  name,
  domain,
  onRefresh,
}: {
  name: string
  domain: CustomDomainInfo
  onRefresh: () => Promise<void>
}) {
  const statusColor =
    domain.status === "active"
      ? "green"
      : domain.status === "error" || domain.status === "blocked"
        ? "red"
        : "orange"

  return (
    <Button
      buttonStyle={"plain"}
      action={async () => {
        const actionIndex = await Dialog.actionSheet({
          title: domain.hostname,
          actions: [
            { label: "复制域名" },
            { label: "解绑", destructive: true },
          ],
        })
        if (actionIndex === 0) {
          Pasteboard.setString(domain.hostname)
          Dialog.alert({ message: "已复制到剪贴板" })
        } else if (actionIndex === 1) {
          const confirmed = await Dialog.confirm({
            title: "确认解绑",
            message: `解绑后 ${domain.hostname} 将不再指向该项目，确定继续吗？`,
            cancelLabel: "取消",
            confirmLabel: "解绑",
          })
          if (!confirmed) return
          try {
            await api.detachCustomDomain(name, domain)
            await onRefresh()
          } catch (e) {
            Dialog.alert({ message: e instanceof Error ? e.message : "解绑失败" })
          }
        }
      }}
    >
      <VStack alignment={"leading"} spacing={4} padding={{ vertical: 6 }}>
        <HStack>
          <Image systemName={"globe"} font={"caption"} foregroundStyle={yellow} />
          <Text font={"subheadline"} bold lineLimit={1}>
            {domain.hostname}
          </Text>
          <Spacer />
          {domain.status ? (
            <Text font={"caption2"} foregroundStyle={statusColor as any} bold>
              {statusLabel(domain.status)}
            </Text>
          ) : null}
        </HStack>
        <HStack spacing={12}>
          {domain.zone_name ? (
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
              站点: {domain.zone_name}
            </Text>
          ) : null}
          {domain.environment ? (
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
              环境: {domain.environment}
            </Text>
          ) : null}
          {domain.certificate_authority ? (
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
              证书: {domain.certificate_authority}
            </Text>
          ) : null}
        </HStack>
      </VStack>
    </Button>
  )
}

function statusLabel(status: string): string {
  switch (status) {
    case "active":
      return "已生效"
    case "pending":
      return "待生效"
    case "initializing":
      return "初始化中"
    case "deactivated":
      return "已停用"
    case "blocked":
      return "已阻止"
    case "error":
      return "错误"
    default:
      return status
  }
}

function DomainBinder({
  name,
  isPages,
  zones,
  onBound,
}: {
  name: string
  isPages: boolean
  zones: ZoneInfo[]
  onBound: () => Promise<void>
}) {
  const dismiss = Navigation.useDismiss()
  const hostname = useObservable<string>("")
  const saving = useObservable<boolean>(false)

  const normalized = normalizeHostname(hostname.value)
  const hostnameError = hostname.value ? validateHostname(normalized) : null
  const matchedZone = hostnameError ? null : matchZoneForHostname(normalized, zones)

  async function handleSave(): Promise<void> {
    const target = normalizeHostname(hostname.value)
    const invalid = validateHostname(target)
    if (invalid) {
      await Dialog.alert({ message: invalid })
      return
    }

    // Worker 的绑定接口要求 zone_id：找不到归属站点就直接拦住，
    // 否则请求发出去只会拿到一句语焉不详的 API 报错。
    const zone = matchZoneForHostname(target, zones)
    if (!isPages && !zone) {
      await Dialog.alert({
        title: "找不到所属站点",
        message: `${target} 不属于当前账号下的任何站点。请先在「域名管理」里确认该域名已添加到 Cloudflare。`,
      })
      return
    }

    try {
      saving.setValue(true)
      if (isPages) {
        await api.attachPagesCustomDomain(name, target)
      } else {
        await api.attachWorkerCustomDomain(name, target, zone!.id)
      }
      await onBound()
      await Dialog.alert({
        title: "已提交绑定",
        message: `${target} 已绑定到 ${name}。证书签发可能需要几分钟，稍后下拉刷新查看状态。`,
      })
      dismiss()
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "绑定失败" })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"绑定自定义域名"}
        toolbar={{
          topBarLeading: [<Button title={"取消"} action={dismiss} />],
          topBarTrailing: [
            saving.value
              ? <ProgressView />
              : <Button title={"绑定"} action={handleSave} disabled={!hostname.value} />,
          ],
        }}
      >
        <Section
          header={<Text>域名</Text>}
          footer={
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              可直接粘贴完整网址，会自动去掉协议与路径。
            </Text>
          }
        >
          <TextField
            title={"域名"}
            value={hostname}
            prompt={"例如: api.example.com"}
            autocorrectionDisabled={true}
            textInputAutocapitalization={"never"}
          />
        </Section>

        {hostname.value ? (
          <Section title={"解析结果"}>
            <HStack>
              <Text>实际绑定</Text>
              <Spacer />
              <Text foregroundStyle={hostnameError ? "red" : "secondaryLabel"} lineLimit={1}>
                {normalized || "—"}
              </Text>
            </HStack>
            {hostnameError ? (
              <Text font={"caption"} foregroundStyle={"red"}>{hostnameError}</Text>
            ) : (
              <HStack>
                <Text>所属站点</Text>
                <Spacer />
                <Text foregroundStyle={matchedZone ? "green" : "orange"} lineLimit={1}>
                  {matchedZone ? matchedZone.name : "未找到"}
                </Text>
              </HStack>
            )}
            {!hostnameError && !matchedZone ? (
              <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                {isPages
                  ? "该域名不在当前账号的站点列表里。Pages 仍可绑定，但需要你自行到域名服务商处添加 CNAME 记录。"
                  : "Worker 自定义域名必须属于当前账号下的站点，请先在「域名管理」中添加该域名。"}
              </Text>
            ) : null}
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}
