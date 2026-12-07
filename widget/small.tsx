import { HStack, VStack, Text, Image, Path, Script, Spacer, Rectangle, ZStack } from "scripting"
import { formatCount } from "../util/format"
import { textSecondary, textTertiary, barBackground } from "./theme"

export function View({ all, pages, workers }: { all: number; pages: number; workers: number }) {
  if (!all || all === 0) {
    return (
      <VStack padding={true}>
        <Header />
        <Spacer />
        <Text font={"caption"} foregroundStyle={textSecondary()}>加载中...</Text>
        <Spacer />
      </VStack>
    )
  }

  const remain = all - workers - pages

  return (
    <VStack padding={true} spacing={6}>
      <Header />
      <Spacer />
      <ProgressBar value={workers / all} label={"Workers"} count={formatCount(workers)} symbol={"bolt.fill"} />
      <ProgressBar value={pages / all} label={"Pages"} count={formatCount(pages)} symbol={"square.stack.3d.forward.dottedline"} />
      <HStack>
        <Spacer />
        <Text font={"caption2"} foregroundStyle={textTertiary()} monospacedDigit={true}>
          剩余 {formatCount(remain)} 次
        </Text>
      </HStack>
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
        <Text font={"subheadline"} fontWeight={"semibold"}>{"Compute"}</Text>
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

function ProgressBar({ value, label, count, symbol }: { value: number; label: string; count: string; symbol: string }) {
  const cornerRadius = 10
  return (
    <ZStack alignment={"leading"}>
      <Rectangle
        foregroundStyle={barBackground()}
        clipShape={{
          type: "rect",
          cornerRadius: cornerRadius,
        }}
        overlay={
          <Rectangle
            foregroundStyle={{
              gradient: true,
              color: "systemOrange",
            }}
            opacity={0.76}
            scaleEffect={{
              x: Math.max(value, 0.01),
              y: 1,
              anchor: "leading",
            }}
            clipShape={{
              type: "rect",
              cornerRadius: cornerRadius,
            }}
          />
        }
      />
      <HStack foregroundStyle={textSecondary()} font={"caption"}>
        <Image padding={{ leading: 8 }} systemName={symbol} frame={{ height: 0, width: 20 }} />
        <Text fontWeight={"medium"}>{label}</Text>
        <Spacer />
        <Text padding={{ trailing: 8 }} monospacedDigit={true} fontWeight={"semibold"}>{count}</Text>
      </HStack>
    </ZStack>
  )
}
