import {
  HStack,
  VStack,
  Text,
  Image,
  Spacer,
  Rectangle,
  ZStack,
} from "scripting"
import { formatCount } from "../util/format"
import { textSecondary, textTertiary, barBackground } from "./theme"

export function View({
  all,
  pages,
  workers,
  workerStatus,
}: {
  all: number
  pages: number
  workers: number
  workerStatus: {
    requests: number
    subrequests: number
    errors: number
    cpuTime: number
  }
}) {
  if (!all || all <= 0) {
    return (
      <VStack padding={true} spacing={8}>
        <Header />
        <Spacer />
        <Text font={"caption"} foregroundStyle={textSecondary()}>正在加载用量...</Text>
        <Spacer />
      </VStack>
    )
  }

  const safeAll = Math.max(all, 1)
  const workerRatio = Math.max(0, Math.min(workers / safeAll, 1))
  const pagesRatio = Math.max(0, Math.min(pages / safeAll, 1))

  return (
    <VStack padding={true} spacing={9}>
      <Header />

      <HStack spacing={8}>
        <UsageTile
          icon={"bolt.fill"}
          title={"Workers"}
          value={workers}
          percent={workerRatio}
          color={"systemOrange"}
          align={"leading"}
        />
        <UsageTile
          icon={"square.stack.3d.forward.dottedline"}
          title={"Pages"}
          value={pages}
          percent={pagesRatio}
          color={"systemBlue"}
          align={"trailing"}
        />
      </HStack>

      <HStack spacing={10}>
        <MiniStat icon={"arrow.up.arrow.down"} label={"请求"} value={formatCount(workerStatus.requests)} />
        <MiniStat icon={"cpu"} label={"CPU"} value={`${workerStatus.cpuTime.toFixed(1)}ms`} />
        <MiniStat
          icon={"exclamationmark.triangle.fill"}
          label={"错误"}
          value={formatCount(workerStatus.errors)}
          color={workerStatus.errors > 0 ? "red" : "systemOrange"}
        />
      </HStack>
    </VStack>
  )
}

function Header() {
  return (
    <HStack spacing={6}>
      <Image systemName={"cloud.fill"} foregroundStyle={"systemOrange"} font={"subheadline"} />
      <Text font={"subheadline"} fontWeight={"semibold"}>CFPanel</Text>
      <Spacer />
      <Text font={"caption2"} foregroundStyle={textSecondary()} monospacedDigit={true}>
        {new Date().toLocaleString(undefined, { hour: "2-digit", minute: "2-digit" })}
      </Text>
    </HStack>
  )
}

function UsageTile({
  icon,
  title,
  value,
  percent,
  color,
  align,
}: {
  icon: string
  title: string
  value: number
  percent: number
  color: string
  align: "leading" | "trailing"
}) {
  return (
    <VStack alignment={align} spacing={3} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={4}>
        {align === "leading" ? <Image systemName={icon} foregroundStyle={color as any} font={"caption2"} /> : null}
        <Text font={"caption2"} foregroundStyle={textSecondary()}>{title}</Text>
        {align === "trailing" ? <Image systemName={icon} foregroundStyle={color as any} font={"caption2"} /> : null}
      </HStack>

      <Text font={"title3"} fontWeight={"bold"} monospacedDigit={true}>{formatCount(value)}</Text>

      <HStack spacing={6}>
        <Bar value={percent} color={color} />
        <Text font={"caption2"} foregroundStyle={textTertiary()} monospacedDigit={true}>
          {(percent * 100).toFixed(1)}%
        </Text>
      </HStack>
    </VStack>
  )
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <ZStack alignment={"leading"} frame={{ height: 5, maxWidth: "infinity" }}>
      <Rectangle
        foregroundStyle={barBackground()}
        clipShape={{ type: "rect", cornerRadius: 2.5 }}
      />
      <Rectangle
        foregroundStyle={color as any}
        scaleEffect={{ x: Math.max(value, 0.01), y: 1, anchor: "leading" }}
        clipShape={{ type: "rect", cornerRadius: 2.5 }}
      />
    </ZStack>
  )
}

function MiniStat({
  icon,
  label,
  value,
  color = "systemOrange",
}: {
  icon: string
  label: string
  value: string
  color?: string
}) {
  return (
    <VStack alignment={"leading"} spacing={2} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={4}>
        <Image systemName={icon} foregroundStyle={color as any} font={"caption2"} />
        <Text font={"caption2"} foregroundStyle={textSecondary()}>{label}</Text>
      </HStack>
      <Text font={"caption"} fontWeight={"semibold"} monospacedDigit={true}>
        {value}
      </Text>
    </VStack>
  )
}
