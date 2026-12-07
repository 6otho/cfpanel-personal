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
  useEffect,
  useObservable,
} from "scripting";
import { api, ZoneInfo, AnalyticsData } from "../util/api";
import { yellow } from "../util/const";
import { formatBytes } from "../util/format";
import { View as DnsRecordsView } from "./dns-records";
import { View as SslTlsView } from "./ssl-tls";
import { View as CacheView } from "./cache";
import { View as PageRulesView } from "./page-rules";
import { View as FirewallView } from "./firewall";

const DATE_RANGES = [
  { value: "1d", label: "最近 24 小时", days: 1 },
  { value: "7d", label: "最近 7 天", days: 7 },
  { value: "30d", label: "最近 30 天", days: 30 },
];

export function View({ zone }: { zone: ZoneInfo }) {
  const dismiss = Navigation.useDismiss();

  const statusColor =
    zone.status === "active"
      ? "green"
      : zone.status === "pending"
        ? ("orange" as any)
        : ("red" as any);
  const statusLabel =
    zone.status === "active"
      ? "活跃"
      : zone.status === "pending"
        ? "待验证"
        : zone.status;

  const range = useObservable<string>("7d");
  const analyticsData = useObservable<AnalyticsData | null>(null);
  const analyticsLoading = useObservable<boolean>(true);
  const analyticsError = useObservable<string | null>(null);

  async function fetchAnalytics() {
    try {
      analyticsLoading.setValue(true);
      analyticsError.setValue(null);

      const rangeConfig = DATE_RANGES.find((r) => r.value === range.value) || DATE_RANGES[1];
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 86400000);
      const until = tomorrow.toISOString().split("T")[0];
      const since = new Date(now.getTime() - (rangeConfig.days - 1) * 86400000)
        .toISOString()
        .split("T")[0];

      const result = await api.getZoneAnalytics(zone.id, since, until);
      analyticsData.setValue(result);
    } catch (e) {
      analyticsError.setValue(e instanceof Error ? e.message : "获取分析数据失败");
    } finally {
      analyticsLoading.setValue(false);
    }
  }

  useEffect(() => {
    fetchAnalytics();
  }, [range.value]);

  const d = analyticsData.value;
  const cacheHitRate = d && d.requests > 0
    ? ((d.cachedRequests / d.requests) * 100).toFixed(1)
    : "0.0";
  const bandwidthCacheRate = d && d.bandwidth > 0
    ? ((d.cachedBandwidth / d.bandwidth) * 100).toFixed(1)
    : "0.0";

  // 按状态码分组 (2xx, 3xx, 4xx, 5xx)
  const statusGroups = d ? groupStatus(d.statusMap) : [];

  return (
    <NavigationStack>
      <List
        navigationTitle={zone.name}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
        }}
        refreshable={fetchAnalytics}
      >
        {/* 域名信息 */}
        <Section title={"域名信息"}>
          <InfoRow label={"状态"}>
            <Text font={"caption"} foregroundStyle={statusColor} bold>{statusLabel}</Text>
          </InfoRow>
          <InfoRow label={"类型"}><Text>{zone.type}</Text></InfoRow>
          {zone.plan && <InfoRow label={"套餐"}><Text>{zone.plan.name}</Text></InfoRow>}
          <VStack alignment={"leading"} spacing={2} padding={{ vertical: 4 }}>
            <Text foregroundStyle={"secondaryLabel"}>NS 记录</Text>
            {zone.name_servers?.map((ns: string, i: number) => (
              <Text key={i} font={"caption"} foregroundStyle={"secondaryLabel"}>{ns}</Text>
            ))}
          </VStack>
          <InfoRow label={"创建日期"}>
            <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
              {new Date(zone.created_on).toLocaleDateString("zh-CN")}
            </Text>
          </InfoRow>
        </Section>

        {/* 管理 */}
        <Section title={"管理"}>
          <NavButton icon={"server.rack"} title={"DNS 记录"} onTap={() => Navigation.present(<DnsRecordsView zoneId={zone.id} zoneName={zone.name} />)} />
          <NavButton icon={"lock.shield"} title={"SSL/TLS"} onTap={() => Navigation.present(<SslTlsView zoneId={zone.id} zoneName={zone.name} />)} />
          <NavButton icon={"arrow.triangle.2.circlepath"} title={"缓存管理"} onTap={() => Navigation.present(<CacheView zoneId={zone.id} zoneName={zone.name} />)} />
          <NavButton icon={"doc.text.magnifyingglass"} title={"页面规则"} onTap={() => Navigation.present(<PageRulesView zoneId={zone.id} zoneName={zone.name} />)} />
          <NavButton icon={"flame"} title={"防火墙规则"} onTap={() => Navigation.present(<FirewallView zoneId={zone.id} zoneName={zone.name} />)} />
        </Section>

        {/* 流量分析 */}
        <Section title={"流量分析"}>
          <Picker title={"时间范围"} value={range}>
            {DATE_RANGES.map((r) => (
              <Text key={r.value} tag={r.value}>{r.label}</Text>
            ))}
          </Picker>
        </Section>

        {analyticsLoading.value ? (
          <Section>
            <HStack padding={{ vertical: 16 }} frame={{ maxWidth: "infinity" }}>
              <Spacer /><ProgressView /><Spacer />
            </HStack>
          </Section>
        ) : analyticsError.value ? (
          <Section>
            <VStack padding={12} spacing={8}>
              <Text font={"caption"} foregroundStyle={"red"}>{analyticsError.value}</Text>
              <Button title={"重试"} action={fetchAnalytics} />
            </VStack>
          </Section>
        ) : d ? (
          <>
            {/* 请求 */}
            <Section title={"请求"}>
              <StatRow icon={"arrow.up.arrow.down"} label={"总请求"} value={d.requests.toLocaleString()} />
              <StatRow icon={"arrow.triangle.branch"} label={"已缓存"} value={d.cachedRequests.toLocaleString()} sub={`命中率 ${cacheHitRate}%`} />
              <StatRow icon={"doc.text"} label={"页面浏览"} value={d.pageViews.toLocaleString()} />
            </Section>

            {/* 带宽 */}
            <Section title={"带宽"}>
              <StatRow icon={"internaldrive"} label={"总带宽"} value={formatBytes(d.bandwidth)} />
              <StatRow icon={"arrow.triangle.branch"} label={"已缓存"} value={formatBytes(d.cachedBandwidth)} sub={`节省 ${bandwidthCacheRate}%`} />
            </Section>

            {/* 安全 & 访客 */}
            <Section title={"安全与访客"}>
              <StatRow icon={"shield.slash"} label={"威胁"} value={d.threats.toLocaleString()} />
              <StatRow icon={"person.2"} label={"独立访客"} value={d.uniqueVisitors.toLocaleString()} />
            </Section>

            {/* 状态码 */}
            {statusGroups.length > 0 && (
              <Section title={"状态码分布"}>
                {statusGroups.map((g) => (
                  <StatRow
                    key={g.label}
                    icon={g.icon}
                    label={g.label}
                    value={g.count.toLocaleString()}
                    sub={d.requests > 0 ? `${((g.count / d.requests) * 100).toFixed(1)}%` : ""}
                    color={g.color}
                  />
                ))}
              </Section>
            )}
          </>
        ) : null}
      </List>
    </NavigationStack>
  );
}

function InfoRow({ label, children }: { label: string; children: any }) {
  return (
    <HStack padding={{ vertical: 4 }}>
      <Text foregroundStyle={"secondaryLabel"}>{label}</Text>
      <Spacer />
      {children}
    </HStack>
  );
}

function NavButton({ icon, title, onTap }: { icon: string; title: string; onTap: () => void }) {
  return (
    <Button action={onTap} buttonStyle={"plain"}>
      <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
        <Image systemName={icon} foregroundStyle={yellow} />
        <Text>{title}</Text>
        <Spacer />
        <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
      </HStack>
    </Button>
  );
}

function StatRow({ icon, label, value, sub, color }: { icon: string; label: string; value: string; sub?: string; color?: string }) {
  return (
    <HStack padding={{ vertical: 5 }}>
      <Image systemName={icon} foregroundStyle={(color || yellow) as any} />
      <Text>{label}</Text>
      <Spacer />
      <VStack alignment={"trailing"} spacing={1}>
        <Text font={"subheadline"} fontWeight={"semibold"} monospacedDigit={true}>{value}</Text>
        {sub ? <Text font={"caption2"} foregroundStyle={"secondaryLabel"}>{sub}</Text> : null}
      </VStack>
    </HStack>
  );
}

function groupStatus(statusMap: { status: number; count: number }[]): { label: string; count: number; icon: string; color: string }[] {
  const buckets: Record<string, { label: string; count: number; icon: string; color: string }> = {
    "2xx": { label: "2xx 成功", count: 0, icon: "checkmark.circle", color: "green" },
    "3xx": { label: "3xx 重定向", count: 0, icon: "arrow.turn.right.up", color: "blue" },
    "4xx": { label: "4xx 客户端错误", count: 0, icon: "exclamationmark.triangle", color: "orange" },
    "5xx": { label: "5xx 服务端错误", count: 0, icon: "xmark.circle", color: "red" },
  };

  for (const s of statusMap) {
    const key = Math.floor(s.status / 100) + "xx";
    if (buckets[key]) {
      buckets[key].count += s.count;
    }
  }

  return Object.values(buckets).filter((b) => b.count > 0);
}
