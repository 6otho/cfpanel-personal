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
  VStack,
  fetch,
  useEffect,
  useObservable,
} from "scripting"
import { api, WorkerAnalyticsPoint, WorkerAnalyticsSummary } from "../util/api"
import { formatCount } from "../util/format"
import { yellow } from "../util/const"

const TIME_RANGES = [
  { value: "24h", label: "最近 24 小时", days: 1 },
  { value: "7d", label: "最近 7 天", days: 7 },
  { value: "30d", label: "最近 30 天", days: 30 },
]

const STATUS_GROUP_ORDER = [
  "成功",
  "异常",
  "资源限制",
  "客户端中断",
  "取消 / 跳过",
  "其他",
]

const STATUS_GROUP_COLORS: Record<string, string> = {
  "成功": "green",
  "异常": "red",
  "资源限制": "orange",
  "客户端中断": "blue",
  "取消 / 跳过": "gray",
  "其他": "secondaryLabel",
}

function formatDatetime(dt: string, rangeValue: string): string {
  if (!dt) return ""
  try {
    const date = new Date(dt)
    if (rangeValue === "24h") {
      return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
    }
    return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" })
  } catch {
    return dt.substring(0, 10)
  }
}

function humanizeStatus(status: string): string {
  if (!status) return "unknown"
  return status
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
}

function getStatusMeta(status: string): { group: string; color: string; icon: string } {
  const normalized = status.toLowerCase()

  if (normalized.includes("success")) {
    return { group: "成功", color: STATUS_GROUP_COLORS["成功"], icon: "checkmark.circle.fill" }
  }

  if (normalized.includes("cancel") || normalized.includes("skip")) {
    return { group: "取消 / 跳过", color: STATUS_GROUP_COLORS["取消 / 跳过"], icon: "minus.circle.fill" }
  }

  if (normalized.includes("client") || normalized.includes("disconnect")) {
    return { group: "客户端中断", color: STATUS_GROUP_COLORS["客户端中断"], icon: "iphone.slash" }
  }

  if (
    normalized.includes("cpu")
    || normalized.includes("timeout")
    || normalized.includes("exceed")
    || normalized.includes("limit")
    || normalized.includes("memory")
    || normalized.includes("throttle")
  ) {
    return { group: "资源限制", color: STATUS_GROUP_COLORS["资源限制"], icon: "gauge.with.dots.needle.67percent" }
  }

  if (
    normalized.includes("error")
    || normalized.includes("exception")
    || normalized.includes("fail")
    || normalized.includes("throw")
    || normalized.includes("panic")
  ) {
    return { group: "异常", color: STATUS_GROUP_COLORS["异常"], icon: "exclamationmark.triangle.fill" }
  }

  return { group: "其他", color: STATUS_GROUP_COLORS["其他"], icon: "questionmark.circle" }
}

function groupStatusCounts(items: Array<{ status: string; count: number }>): Record<string, number> {
  const grouped: Record<string, number> = {}
  for (const item of items) {
    const meta = getStatusMeta(item.status)
    grouped[meta.group] = (grouped[meta.group] || 0) + item.count
  }
  return grouped
}

function getPeakRequestPoint(points: WorkerAnalyticsPoint[]): WorkerAnalyticsPoint | null {
  if (points.length === 0) return null
  return points.reduce((max, point) => (point.requests > max.requests ? point : max), points[0])
}

function getPeakErrorPoint(points: WorkerAnalyticsPoint[]): WorkerAnalyticsPoint | null {
  if (points.length === 0) return null
  return points.reduce((max, point) => (point.errors > max.errors ? point : max), points[0])
}

function getRecentPoints(points: WorkerAnalyticsPoint[], limit: number = 8): WorkerAnalyticsPoint[] {
  if (points.length <= limit) return points
  return points.slice(points.length - limit)
}

export function View({ scriptName, isPages }: { scriptName: string; isPages: boolean }) {
  const dismiss = Navigation.useDismiss()
  return (
    <NavigationStack>
      <AnalyticsView
        scriptName={scriptName}
        isPages={isPages}
        navigationTitle={scriptName + " 请求面板"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
        }}
      />
    </NavigationStack>
  )
}

function AnalyticsView({ scriptName, isPages }: { scriptName: string; isPages: boolean }) {
  const data = useObservable<WorkerAnalyticsSummary | null>(null)
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)
  const range = useObservable<string>("24h")
  const debugInfo = useObservable<string>("")

  async function fetchData() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const rangeConfig = TIME_RANGES.find((item) => item.value === range.value) || TIME_RANGES[0]
      const result = isPages
        ? await api.getPagesAnalytics(scriptName, rangeConfig.days)
        : await api.getWorkerAnalytics(scriptName, rangeConfig.days)
      data.setValue(result)
      debugInfo.setValue(`采样点 ${result.points.length} / 总请求 ${formatCount(result.totalRequests)}`)
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "获取分析数据失败")
      debugInfo.setValue("点击查看诊断信息")
    } finally {
      loading.setValue(false)
    }
  }

  async function runDiagnose() {
    const now = new Date()
    const endDate = now.toISOString()
    const start = new Date(now)
    start.setDate(start.getDate() - 1)
    start.setUTCHours(0, 0, 0, 0)
    const startDate = start.toISOString()
    const dataset = isPages ? "pagesFunctionsInvocationsAdaptiveGroups" : "workersInvocationsAdaptive"
    const entityLabel = isPages ? "Pages" : "Worker"

    try {
      const [filteredRes, allRes] = await Promise.all([
        fetch("https://api.cloudflare.com/client/v4/graphql", {
          method: "POST",
          headers: { Authorization: `Bearer ${api.token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            query: `{
              viewer {
                accounts(filter: {accountTag: "${api.accountId}"}) {
                  ${dataset}(limit: 20, filter: {datetime_geq: "${startDate}", datetime_leq: "${endDate}", scriptName: "${scriptName}"}) {
                    dimensions { datetimeHour scriptName status }
                    sum { requests errors }
                  }
                }
              }
            }`,
          }),
        }).then((response: any) => response.json()),
        fetch("https://api.cloudflare.com/client/v4/graphql", {
          method: "POST",
          headers: { Authorization: `Bearer ${api.token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            query: `{
              viewer {
                accounts(filter: {accountTag: "${api.accountId}"}) {
                  ${dataset}(limit: 20, filter: {datetime_geq: "${startDate}", datetime_leq: "${endDate}"}) {
                    dimensions { datetimeHour scriptName status }
                    sum { requests errors }
                  }
                }
              }
            }`,
          }),
        }).then((response: any) => response.json()),
      ])

      const filtered: any[] = filteredRes?.data?.viewer?.accounts?.[0]?.[dataset] || []
      const all: any[] = allRes?.data?.viewer?.accounts?.[0]?.[dataset] || []
      const allScripts = [...new Set(all.map((item: any) => item?.dimensions?.scriptName).filter(Boolean))].join(", ")

      const lines = [
        `查询对象: ${entityLabel} "${scriptName}"`,
        `时间范围: ${startDate.substring(11, 16)} ~ ${endDate.substring(11, 16)} UTC`,
        "",
        `精确过滤结果: ${filtered.length} 条`,
        ...filtered.map((item: any) => {
          const hour = item?.dimensions?.datetimeHour?.substring(0, 13) || "-"
          const status = item?.dimensions?.status || "unknown"
          return `  ${hour}Z  ${status}  ${item?.sum?.requests || 0} req`
        }),
        filtered.length === 0 ? "  当前时间段没有聚合数据" : "",
        "",
        `账号内最近活跃对象: ${allScripts || "无"}`,
        `GraphQL 错误: ${JSON.stringify(filteredRes?.errors || [])}`,
      ]

      await Dialog.alert({
        title: "诊断结果",
        message: lines.join("\n").substring(0, 2500),
      })
    } catch (e) {
      await Dialog.alert({ title: "请求失败", message: String(e) })
    }
  }

  useEffect(() => {
    fetchData()
  }, [range.value])

  if (loading.value && !data.value) {
    return <ProgressView />
  }

  if (error.value && !data.value) {
    return (
      <VStack padding={20} spacing={10}>
        <Text foregroundStyle={"red"}>{error.value}</Text>
        <Button title={"重试"} action={fetchData} />
        <Button title={"诊断"} action={runDiagnose} />
      </VStack>
    )
  }

  return (
    <List refreshable={fetchData}>
      <Section>
        <Picker title={"时间范围"} value={range}>
          {TIME_RANGES.map((item) => (
            <Text key={item.value} tag={item.value}>{item.label}</Text>
          ))}
        </Picker>
      </Section>

      <Section>
        <Button action={runDiagnose} buttonStyle={"plain"}>
          <HStack padding={{ vertical: 4 }}>
            <Image systemName={"ladybug"} foregroundStyle={"secondaryLabel"} font={"caption"} />
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              {debugInfo.value || "查看聚合诊断信息"}
            </Text>
            <Spacer />
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>诊断</Text>
          </HStack>
        </Button>
      </Section>

      {loading.value ? (
        <Section>
          <HStack frame={{ maxWidth: "infinity" }} padding={20}>
            <Spacer />
            <ProgressView />
            <Spacer />
          </HStack>
        </Section>
      ) : null}

      {data.value ? (
        <>
          <SummarySection data={data.value} isPages={isPages} rangeValue={range.value} />
          <RequestTrendSection data={data.value} rangeValue={range.value} scriptName={scriptName} />
          <ErrorTrendSection data={data.value} rangeValue={range.value} />
          <LogAnalysisSection data={data.value} rangeValue={range.value} />
          <InvocationStatusSection data={data.value} />
          {!isPages ? <PerformanceSection data={data.value} rangeValue={range.value} /> : null}
        </>
      ) : null}
    </List>
  )
}

function SummarySection({
  data,
  isPages,
  rangeValue,
}: {
  data: WorkerAnalyticsSummary
  isPages: boolean
  rangeValue: string
}) {
  const peakPoint = getPeakRequestPoint(data.points)
  const latestPoint = data.points[data.points.length - 1]

  return (
    <Section title={"请求概览"}>
      {latestPoint ? (
        <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
          最近采样点: {formatDatetime(latestPoint.datetime, rangeValue)} / {formatCount(latestPoint.requests)} 请求
        </Text>
      ) : null}
      <MetricRow icon={"arrow.up.arrow.down"} label={"总请求"} value={formatCount(data.totalRequests)} color={yellow} />
      <MetricRow icon={"chart.line.uptrend.xyaxis"} label={"峰值请求"} value={formatCount(peakPoint?.requests || 0)} color={"blue"} />
      <MetricRow icon={"percent"} label={"错误率"} value={data.errorRate.toFixed(2) + "%"} color={data.errorRate > 5 ? "red" : "green"} />
      <MetricRow icon={"exclamationmark.triangle.fill"} label={"错误数"} value={formatCount(data.totalErrors)} color={"red"} />
      {!isPages ? (
        <MetricRow icon={"cpu"} label={"平均 CPU"} value={data.avgCpuTime.toFixed(1) + "ms"} color={"blue"} />
      ) : (
        <MetricRow icon={"arrow.triangle.branch"} label={"子请求"} value={formatCount(data.totalSubrequests)} color={"blue"} />
      )}
    </Section>
  )
}

function RequestTrendSection({
  data,
  rangeValue,
  scriptName,
}: {
  data: WorkerAnalyticsSummary
  rangeValue: string
  scriptName: string
}) {
  if (data.points.length === 0) {
    return (
      <Section title={"请求趋势"}>
        <VStack padding={16} spacing={6}>
          <Image systemName={"chart.xyaxis.line"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
          <Text foregroundStyle={"secondaryLabel"} font={"subheadline"}>
            {scriptName} 在此时间段内没有请求记录
          </Text>
          <Text foregroundStyle={"tertiaryLabel"} font={"caption"}>
            如果这是 Pages 项目，只有启用 Functions 的请求会出现在这里
          </Text>
        </VStack>
      </Section>
    )
  }

  const recentPoints = getRecentPoints(data.points)
  const maxRequests = Math.max(...recentPoints.map((point) => point.requests), 1)
  const peakPoint = getPeakRequestPoint(data.points)

  return (
    <Section title={"请求趋势"}>
      {peakPoint ? (
        <MetricRow
          icon={"burst"}
          label={"峰值窗口"}
          value={`${formatDatetime(peakPoint.datetime, rangeValue)} · ${formatCount(peakPoint.requests)}`}
          color={yellow}
        />
      ) : null}
      {recentPoints.map((point) => (
        <ProgressRow
          key={point.datetime}
          icon={"waveform.path.ecg"}
          label={formatDatetime(point.datetime, rangeValue)}
          value={formatCount(point.requests)}
          progress={point.requests / maxRequests}
          color={yellow}
          sub={point.errors > 0 ? `错误 ${formatCount(point.errors)}` : undefined}
        />
      ))}
    </Section>
  )
}

function ErrorTrendSection({ data, rangeValue }: { data: WorkerAnalyticsSummary; rangeValue: string }) {
  if (data.points.length === 0 || data.totalErrors === 0) {
    return null
  }

  const errorPoints = getRecentPoints(data.points.filter((point) => point.errors > 0))
  const maxErrors = Math.max(...errorPoints.map((point) => point.errors), 1)

  return (
    <Section title={"成功 / 错误"}>
      {errorPoints.map((point) => {
        const success = Math.max(point.requests - point.errors, 0)
        const errorRate = point.requests > 0 ? (point.errors / point.requests) * 100 : 0
        return (
          <ProgressRow
            key={point.datetime}
            icon={"exclamationmark.triangle.fill"}
            label={formatDatetime(point.datetime, rangeValue)}
            value={`${formatCount(point.errors)} / ${formatCount(point.requests)}`}
            progress={point.errors / maxErrors}
            color={"red"}
            sub={`成功 ${formatCount(success)} · 错误率 ${errorRate.toFixed(1)}%`}
          />
        )
      })}
    </Section>
  )
}

function LogAnalysisSection({ data, rangeValue }: { data: WorkerAnalyticsSummary; rangeValue: string }) {
  if (data.points.length === 0 || data.statusMap.length === 0) {
    return null
  }

  const grouped = groupStatusCounts(data.statusMap)
  const total = data.totalRequests || 1
  const peakErrorPoint = getPeakErrorPoint(data.points)

  return (
    <Section title={"日志分析"}>
      {peakErrorPoint && peakErrorPoint.errors > 0 ? (
        <MetricRow
          icon={"flame.fill"}
          label={"错误峰值窗口"}
          value={`${formatDatetime(peakErrorPoint.datetime, rangeValue)} · ${formatCount(peakErrorPoint.errors)}`}
          color={"red"}
        />
      ) : null}
      {STATUS_GROUP_ORDER.filter((group) => grouped[group] > 0).map((group) => (
        <ProgressRow
          key={group}
          icon={group === "成功" ? "checkmark.circle.fill" : group === "异常" ? "exclamationmark.triangle.fill" : "doc.text.magnifyingglass"}
          label={group}
          value={formatCount(grouped[group])}
          progress={grouped[group] / total}
          color={STATUS_GROUP_COLORS[group]}
          sub={`${((grouped[group] / total) * 100).toFixed(1)}%`}
        />
      ))}
    </Section>
  )
}

function InvocationStatusSection({ data }: { data: WorkerAnalyticsSummary }) {
  if (data.statusMap.length === 0) {
    return null
  }

  const total = data.totalRequests || 1
  const topStatus = data.statusMap.slice(0, 8)
  const maxCount = Math.max(...topStatus.map((item) => item.count), 1)

  return (
    <Section title={"调用状态"}>
      {topStatus.map((item) => {
        const meta = getStatusMeta(item.status)
        return (
          <ProgressRow
            key={item.status}
            icon={meta.icon}
            label={humanizeStatus(item.status)}
            value={formatCount(item.count)}
            progress={item.count / maxCount}
            color={meta.color}
            sub={`${meta.group} · ${((item.count / total) * 100).toFixed(1)}%`}
          />
        )
      })}
    </Section>
  )
}

function PerformanceSection({ data, rangeValue }: { data: WorkerAnalyticsSummary; rangeValue: string }) {
  const points = getRecentPoints(data.points.filter((point) => point.cpuTimeP50 > 0))
  if (points.length === 0) return null

  const maxCpu = Math.max(...points.map((point) => point.cpuTimeP50), 1)

  return (
    <Section title={"性能分析"}>
      {points.map((point) => (
        <ProgressRow
          key={point.datetime}
          icon={"cpu"}
          label={formatDatetime(point.datetime, rangeValue)}
          value={point.cpuTimeP50.toFixed(1) + "ms"}
          progress={point.cpuTimeP50 / maxCpu}
          color={"blue"}
          sub={point.cpuTimeP99 > 0 ? `P99 ${point.cpuTimeP99.toFixed(1)}ms` : undefined}
        />
      ))}
    </Section>
  )
}

function MetricRow({
  icon,
  label,
  value,
  color,
}: {
  icon: string
  label: string
  value: string
  color: string
}) {
  return (
    <HStack padding={{ vertical: 6 }}>
      <Image systemName={icon} foregroundStyle={color as any} />
      <Text>{label}</Text>
      <Spacer />
      <Text font={"subheadline"} fontWeight={"semibold"} monospacedDigit={true}>
        {value}
      </Text>
    </HStack>
  )
}

function ProgressRow({
  icon,
  label,
  value,
  progress,
  color,
  sub,
}: {
  icon: string
  label: string
  value: string
  progress: number
  color: string
  sub?: string
}) {
  const normalizedProgress = Number.isFinite(progress) ? Math.max(0, Math.min(progress, 1)) : 0

  return (
    <VStack padding={{ vertical: 6 }} spacing={4}>
      <HStack>
        <HStack spacing={6}>
          <Image systemName={icon} foregroundStyle={color as any} font={"caption"} />
          <Text font={"subheadline"}>{label}</Text>
        </HStack>
        <Spacer />
        <Text font={"subheadline"} fontWeight={"semibold"} monospacedDigit={true}>
          {value}
        </Text>
      </HStack>
      <ProgressView value={normalizedProgress} total={1} progressViewStyle={"linear"} />
      {sub ? (
        <Text font={"caption2"} foregroundStyle={"secondaryLabel"}>
          {sub}
        </Text>
      ) : null}
    </VStack>
  )
}
