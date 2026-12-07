import {
  HStack,
  VStack,
  Text,
  Image,
  Spacer,
} from "scripting"
import { AnalyticsData } from "../util/api"
import { formatBytes, formatCount } from "../util/format"
import { textSecondary } from "./theme"

export function View({ zoneName, data }: { zoneName: string; data: AnalyticsData }) {
  return (
    <VStack padding={true} spacing={6}>
      <HStack>
        <Image systemName={"waveform.path.ecg"} foregroundStyle={"systemOrange"} font={"title3"} />
        <Spacer />
        <VStack alignment={"trailing"}>
          <Text font={"caption"} fontWeight={"medium"} lineLimit={1}>{zoneName}</Text>
          <Text font={"caption2"} foregroundStyle={textSecondary()}>24h 流量</Text>
        </VStack>
      </HStack>
      <Spacer minLength={4} />
      <HStack spacing={12}>
        <VStack alignment={"leading"} spacing={4}>
          <MetricItem icon={"arrow.up.arrow.down"} label={"请求"} value={formatCount(data.requests)} />
          <MetricItem icon={"shield.fill"} label={"威胁"} value={formatCount(data.threats)} isWarning={data.threats > 0} />
        </VStack>
        <Spacer />
        <VStack alignment={"trailing"} spacing={4}>
          <MetricItem icon={"arrow.down.circle"} label={"带宽"} value={formatBytes(data.bandwidth)} trailing />
          <MetricItem icon={"person.fill"} label={"访客"} value={formatCount(data.uniqueVisitors)} trailing />
        </VStack>
      </HStack>
    </VStack>
  )
}

function MetricItem({
  icon,
  label,
  value,
  trailing,
  isWarning,
}: {
  icon: string
  label: string
  value: string
  trailing?: boolean
  isWarning?: boolean
}) {
  return (
    <VStack alignment={trailing ? "trailing" : "leading"} spacing={1}>
      <HStack spacing={3}>
        {!trailing && <Image systemName={icon} foregroundStyle={isWarning ? "red" : "systemOrange"} font={"caption2"} />}
        <Text font={"caption2"} foregroundStyle={textSecondary()}>{label}</Text>
        {trailing && <Image systemName={icon} foregroundStyle={isWarning ? "red" : "systemOrange"} font={"caption2"} />}
      </HStack>
      <Text
        font={"callout"}
        fontWeight={"semibold"}
        monospacedDigit={true}
        foregroundStyle={isWarning ? "red" : undefined}
      >
        {value}
      </Text>
    </VStack>
  )
}
