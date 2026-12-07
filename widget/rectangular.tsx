import { VStack, HStack, Text, Image, Spacer, Gauge, Path, Script } from "scripting"
import { formatCount } from "../util/format"

export function View({ all, pages, workers }: { all: number; pages: number; workers: number }) {
  const total = pages + workers
  const remain = all - total
  const percent = ((total / all) * 100).toFixed(0)

  return (
    <VStack alignment="leading" spacing={2}>
      <HStack spacing={4}>
        <Image
          filePath={Path.join(Script.directory, "image/CloudFlare.PNG")}
          resizable={true}
          scaleToFit={true}
          frame={{ width: 16, height: 16 }}
        />
        <Text font="caption" fontWeight="semibold">Cloudflare</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" monospacedDigit={true}>{percent}%</Text>
      </HStack>
      <Gauge
        gaugeStyle="accessoryLinearCapacity"
        min={0}
        max={all}
        value={total}
        tint={"systemOrange"}
        label={<Text>usage</Text>}
      />
      <HStack>
        <Text font="caption2" foregroundStyle="secondaryLabel">
          剩余 {formatCount(remain)}
        </Text>
        <Spacer />
        <Text font="caption2" foregroundStyle="tertiaryLabel">
          W:{formatCount(workers)} P:{formatCount(pages)}
        </Text>
      </HStack>
    </VStack>
  )
}
