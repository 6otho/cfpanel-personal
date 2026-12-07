import {
  HStack,
  VStack,
  Text,
  Image,
  Path,
  Script,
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
  if (!all || all === 0) {
    return (
      <VStack padding={true} spacing={8}>
        <Header />
        <Spacer />
        <Text font={"caption"} foregroundStyle={textSecondary()}>加载中...</Text>
      </VStack>
    )
  }

  const { requests, subrequests, errors, cpuTime } = workerStatus

  return (
    <VStack padding={true} spacing={8}>
      <Header />
      <Spacer minLength={2} />

      <HStack spacing={12}>
        <VStack alignment={"leading"} spacing={3}>
          <HStack spacing={4}>
            <Image systemName={"bolt.fill"} foregroundStyle={"systemOrange"} font={"caption"} />
            <Text font={"caption"} foregroundStyle={textSecondary()}>Workers</Text>
          </HStack>
          <UsageBar value={workers / all} />
          <Text font={"title3"} fontWeight={"bold"} monospacedDigit={true}>{formatCount(workers)}</Text>
          <Text font={"caption2"} foregroundStyle={textTertiary()} monospacedDigit={true}>
            {((workers / all) * 100).toFixed(1)}%
          </Text>
        </VStack>
        <Spacer />
        <VStack alignment={"trailing"} spacing={3}>
          <HStack spacing={4}>
            <Text font={"caption"} foregroundStyle={textSecondary()}>Pages</Text>
            <Image systemName={"square.stack.3d.forward.dottedline"} foregroundStyle={"systemOrange"} font={"caption"} />
          </HStack>
          <UsageBar value={pages / all} />
          <Text font={"title3"} fontWeight={"bold"} monospacedDigit={true}>{formatCount(pages)}</Text>
          <Text font={"caption2"} foregroundStyle={textTertiary()} monospacedDigit={true}>
            {((pages / all) * 100).toFixed(1)}%
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={4} />

      <VStack spacing={5}>
        <StatusRow icon={"arrow.up.arrow.down"} label={"请求数"} value={formatCount(requests)} />
        <StatusRow icon={"arrow.triangle.branch"} label={"子请求"} value={formatCount(subrequests)} />
        <StatusRow icon={"cpu"} label={"CPU时间"} value={`${cpuTime.toFixed(2)} ms`} />
        <StatusRow
          icon={"exclamationmark.triangle"}
          label={"错误数"}
          value={formatCount(errors)}
          isError={errors > 0}
        />
      </VStack>
    </VStack>
  )
}

function Header() {
  const logoSize = 28
  return (
    <HStack>
      <Image
        filePath={Path.join(Script.directory, "image/CloudFlare.PNG")}
        resizable={true}
        scaleToFit={true}
        frame={{ width: logoSize, height: logoSize }}
      />
      <Spacer />
      <VStack alignment={"trailing"}>
        <Text font={"subheadline"} fontWeight={"medium"}>Worker 状态</Text>
        <Text font={"caption2"} foregroundStyle={textSecondary()}>
          {new Date().toLocaleString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </VStack>
    </HStack>
  )
}

function UsageBar({ value }: { value: number }) {
  return (
    <ZStack alignment={"leading"} frame={{ height: 4, maxWidth: "infinity" }}>
      <Rectangle
        foregroundStyle={barBackground()}
        clipShape={{ type: "rect", cornerRadius: 2 }}
      />
      <Rectangle
        foregroundStyle={"systemOrange"}
        scaleEffect={{ x: Math.max(value, 0.01), y: 1, anchor: "leading" }}
        clipShape={{ type: "rect", cornerRadius: 2 }}
      />
    </ZStack>
  )
}

function StatusRow({
  icon,
  label,
  value,
  isError = false,
}: {
  icon: string
  label: string
  value: string
  isError?: boolean
}) {
  return (
    <HStack spacing={6}>
      <Image
        systemName={icon}
        foregroundStyle={isError ? "red" : "systemOrange"}
        font={"caption2"}
        frame={{ width: 14 }}
      />
      <Text font={"caption"} foregroundStyle={textSecondary()}>{label}</Text>
      <Spacer />
      <Text
        font={"callout"}
        fontWeight={"medium"}
        foregroundStyle={isError ? "red" : undefined}
        monospacedDigit={true}
      >
        {value}
      </Text>
    </HStack>
  )
}
