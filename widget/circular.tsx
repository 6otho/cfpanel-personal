import { Text, Gauge, Image } from "scripting"
import { formatNumber } from "../util/format"

export function View({ all, workers }: { all: number; workers: number }) {
  if (!all || all === 0) {
    return (
      <Gauge
        gaugeStyle="accessoryCircular"
        min={0}
        max={1}
        value={0}
        tint={"systemOrange"}
        label={<Image systemName={"bolt.fill"} foregroundStyle="secondaryLabel" />}
        currentValueLabel={<Text>...</Text>}
      />
    )
  }

  const remain = all - workers

  return (
    <Gauge
      gaugeStyle="accessoryCircular"
      min={0}
      max={all}
      value={workers}
      tint={"systemOrange"}
      label={<Image systemName={"bolt.fill"} foregroundStyle="secondaryLabel" />}
      currentValueLabel={<Text>{formatNumber(remain)}</Text>}
    />
  )
}
