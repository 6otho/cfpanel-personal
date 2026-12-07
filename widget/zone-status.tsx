import {
  HStack,
  VStack,
  Text,
  Image,
  Spacer,
} from "scripting"
import { ZoneInfo } from "../util/api"
import { textSecondary, textTertiary } from "./theme"

export function View({ zones }: { zones: ZoneInfo[] }) {
  const display = zones.slice(0, 5)

  return (
    <VStack padding={true} spacing={6}>
      <HStack>
        <Image systemName={"network"} foregroundStyle={"systemOrange"} font={"title3"} />
        <Spacer />
        <VStack alignment={"trailing"}>
          <Text font={"caption"} fontWeight={"medium"}>域名状态</Text>
          <Text font={"caption2"} foregroundStyle={textSecondary()}>
            共 {zones.length} 个
          </Text>
        </VStack>
      </HStack>
      <Spacer minLength={2} />
      {display.map((zone: ZoneInfo, i: number) => (
        <HStack key={i} spacing={6}>
          <Image
            systemName={zone.status === "active" ? "circle.fill" : "circle.badge.exclamationmark"}
            foregroundStyle={zone.status === "active" ? "green" : ("orange" as any)}
            font={"caption2"}
          />
          <Text font={"caption"} lineLimit={1}>{zone.name}</Text>
          <Spacer />
          <Text
            font={"caption2"}
            foregroundStyle={zone.status === "active" ? "green" : ("orange" as any)}
          >
            {zone.status === "active" ? "活跃" : "待验证"}
          </Text>
        </HStack>
      ))}
      {zones.length > 5 && (
        <Text font={"caption2"} foregroundStyle={textTertiary()}>
          +{zones.length - 5} 个域名
        </Text>
      )}
    </VStack>
  )
}
