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
  VStack,
  useEffect,
  useObservable,
} from "scripting"
import { api, ZoneInfo } from "../util/api"
import { normalizeHostname, validateHostname } from "../util/domain"
import { View as ZoneDetailView } from "./zone-detail"

export function View() {
  const dismiss = Navigation.useDismiss()
  const data = useObservable<ZoneInfo[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const zones = await api.getZones()
      data.setValue(zones)
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "获取域名列表失败")
    } finally {
      loading.setValue(false)
    }
  }

  async function addZone() {
    const input = await Dialog.prompt({
      title: "添加域名",
      message: "输入要交由 Cloudflare 管理的根域名，例如 example.com",
      placeholder: "example.com",
      confirmLabel: "添加",
      cancelLabel: "取消",
      keyboardType: "URL",
    })
    if (input === null) return

    const name = normalizeHostname(input)
    const invalid = validateHostname(name)
    if (invalid) {
      await Dialog.alert({ message: invalid })
      return
    }

    try {
      const zone = await api.createZone(name)
      await fetchData()
      // 不告诉用户 NS 的话，zone 会一直卡在 pending——这步是必须的，不是装饰
      const ns = zone.name_servers?.join("\n") || "（稍后在域名详情页查看）"
      const copy = await Dialog.confirm({
        title: `${zone.name} 已添加`,
        message: `请到域名注册商处把 NS 改为：\n\n${ns}\n\n改完后 Cloudflare 会自动激活。`,
        confirmLabel: "复制 NS",
        cancelLabel: "知道了",
      })
      if (copy && zone.name_servers?.length) {
        Pasteboard.setString(zone.name_servers.join("\n"))
      }
    } catch (e) {
      await Dialog.alert({ message: e instanceof Error ? e.message : "添加域名失败" })
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <NavigationStack>
      <StackView
        data={data}
        loading={loading}
        error={error}
        fetchData={fetchData}
        navigationTitle={"域名管理"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button title={"添加"} systemImage={"plus"} action={addZone} />,
          ],
        }}
      />
    </NavigationStack>
  )
}

function StackView({
  data,
  loading,
  error,
  fetchData,
}: {
  data: { value: ZoneInfo[] }
  loading: { value: boolean }
  error: { value: string | null }
  fetchData: () => Promise<void>
}) {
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
      <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Image systemName={"globe"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
        <Text foregroundStyle={"secondaryLabel"}>暂无域名</Text>
      </VStack>
    )
  }

  return (
    <List refreshable={fetchData}>
      <Section>
        {data.value.map((zone: ZoneInfo, index: number) => (
          <Button
            key={index}
            action={() => {
              Navigation.present(
                <ZoneDetailView zone={zone} />
              )
            }}
            buttonStyle={"plain"}
          >
            <HStack padding={12} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                          <VStack alignment={"leading"} spacing={4}>
                <HStack spacing={8}>
                  <Text font={"headline"}>{zone.name}</Text>
                  <StatusBadge status={zone.status} />
                </HStack>
                <HStack spacing={4}>
                  <Image
                    systemName={"server.rack"}
                    font={"caption2"}
                    foregroundStyle={"secondaryLabel"}
                  />
                  <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                    {zone.name_servers?.join(", ") || "无"}
                  </Text>
                </HStack>
                <Text font={"caption"} foregroundStyle={"tertiaryLabel"}>
                  类型: {zone.type} · 创建于:{" "}
                  {new Date(zone.created_on).toLocaleDateString("zh-CN")}
                </Text>
              </VStack>
              <Spacer />
              <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
            </HStack>
          </Button>
        ))}
      </Section>
    </List>
  )
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "active"
      ? "green"
      : status === "pending"
        ? ("orange" as any)
        : ("red" as any)
  const label =
    status === "active"
      ? "活跃"
      : status === "pending"
        ? "待验证"
        : status
  return (
    <Text
      font={"caption2"}
      foregroundStyle={color}
      bold
    >
      {label}
    </Text>
  )
}