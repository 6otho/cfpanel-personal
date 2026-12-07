import { HStack, VStack, Text, Image, Path, Script, Gauge, Spacer } from "scripting";
import { yellow } from "../util/const";
// import { formatNumber } from "../utils/format";

export function View({ all, pages, workers }: { all: number; pages: number; workers: number }) {
  const iconSize = 14;
  return (
    <VStack padding={true}>
      <Spacer />
      <Header />
      <Spacer />
      <HStack spacing={11}>
        <VStack>
          <Gauge
            gaugeStyle="accessoryCircular"
            min={0}
            max={all}
            value={pages}
            tint={"tertiarySystemBackground"}
            currentValueLabel={
              <Text bold={true} foregroundStyle="lightGray">
                {pages}
              </Text>
            }
            label={
              <Image
                systemName={"bolt.fill"}
                resizable={true}
                scaleToFit={true}
                foregroundStyle={"secondaryLabel"}
                frame={{ width: iconSize, height: iconSize }}
              />
            }
          />
          <Text padding={{ top: -8 }} bold={true} font={"footnote"} foregroundStyle={yellow}>
            {"Pages"}
          </Text>
        </VStack>
        <VStack>
          <Gauge
            gaugeStyle="accessoryCircular"
            min={0}
            max={all}
            value={workers}
            tint={"tertiarySystemBackground"}
            currentValueLabel={
              <Text bold={true} foregroundStyle="lightGray">
                {workers}
              </Text>
            }
            label={
              <Image
                systemName={"square.2.layers.3d.fill"}
                symbolRenderingMode={"hierarchical"}
                resizable={true}
                scaleToFit={true}
                foregroundStyle={"secondaryLabel"}
                rotationEffect={270}
                frame={{ width: iconSize, height: iconSize }}
              />
            }
          />
          <Text padding={{ top: -8 }} bold={true} font={"footnote"} foregroundStyle={yellow}>
            {"Workers"}
          </Text>
        </VStack>
      </HStack>
      <Spacer />
      <HStack font={"subheadline"}>
        <Text bold={true} foregroundStyle="tertiaryLabel">
          {"Remains:"}
        </Text>
        <Text bold={true} foregroundStyle="secondaryLabel">
          {all - (pages + workers)}
        </Text>
      </HStack>
      <Spacer />
    </VStack>
  );
}

function Header() {
  const logoSize = 32;
  return (
    <HStack>
      <Image
        filePath={Path.join(Script.directory, "image/CloudFlare.PNG")}
        resizable={true}
        scaleToFit={true}
        frame={{ width: logoSize, height: logoSize }}
      />
      <Text font={"headline"} foregroundStyle={yellow}>
        {"𝗖𝗹𝗼𝘂𝗱𝗳𝗹𝗮𝗿𝗲"}
      </Text>
    </HStack>
  );
}
