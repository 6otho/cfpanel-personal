import { Button, Script, Widget } from "scripting";
import { ReloadIntent } from "./app_intents";
import { api } from "./util/api";
import { View as Circle } from "./widget/circular";
import { View as Small } from "./widget/small";
import { View as Rectangular } from "./widget/rectangular";
import { View as Large } from "./widget/large";
import { View as Medium } from "./widget/medium";
import { View as ZoneStatusWidget } from "./widget/zone-status";
import { View as TrafficWidget } from "./widget/traffic";

(async () => {
  const CACHE_KEY = "widget_cache_" + Widget.family + "_" + (Script.widgetParameter || "");

  // 尝试多次加载账号信息
  let retries = 3;
  while (retries > 0 && !api.token) {
    api.loadAccounts();
    if (!api.token) {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 150));
      retries--;
    }
  }

  // 没有令牌时尝试使用缓存数据
  const noToken = !api.token;
  function presentCacheOrThrow(e?: any) {
    const cached = Storage.get(CACHE_KEY) as any;
    if (!cached) throw e || new Error("请填写令牌");
    return cached;
  }

  const param = (Script.widgetParameter || "").trim();

  switch (Widget.family) {
    case "accessoryCircular": {
      try {
        if (noToken) throw new Error("请填写令牌");
        const { all, workers } = await api.getUsage();
        const data = { all, workers };
        Storage.set(CACHE_KEY, data);
        Widget.present(
          <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
            <Circle all={all} workers={workers} />
          </Button>
        );
      } catch (e) {
        const cached = presentCacheOrThrow(e);
        Widget.present(
          <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
            <Circle all={cached.all} workers={cached.workers} />
          </Button>
        );
      }
      break;
    }

    case "accessoryRectangular": {
      try {
        if (noToken) throw new Error("请填写令牌");
        const { all, pages, workers } = await api.getUsage();
        const data = { all, pages, workers };
        Storage.set(CACHE_KEY, data);
        Widget.present(
          <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
            <Rectangular all={all} pages={pages} workers={workers} />
          </Button>
        );
      } catch (e) {
        const cached = presentCacheOrThrow(e);
        Widget.present(
          <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
            <Rectangular all={cached.all} pages={cached.pages} workers={cached.workers} />
          </Button>
        );
      }
      break;
    }

    case "systemSmall": {
      if (param === "zones") {
        try {
          if (noToken) throw new Error("请填写令牌");
          const zones = await api.getZones();
          Storage.set(CACHE_KEY, { zones });
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <ZoneStatusWidget zones={zones} />
            </Button>
          );
        } catch (e) {
          const cached = presentCacheOrThrow(e);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <ZoneStatusWidget zones={cached.zones} />
            </Button>
          );
        }
      } else {
        try {
          if (noToken) throw new Error("请填写令牌");
          const { all, pages, workers } = await api.getUsage();
          const data = { all, pages, workers };
          Storage.set(CACHE_KEY, data);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <Small all={all} pages={pages} workers={workers} />
            </Button>
          );
        } catch (e) {
          const cached = presentCacheOrThrow(e);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <Small all={cached.all} pages={cached.pages} workers={cached.workers} />
            </Button>
          );
        }
      }
      break;
    }

    case "systemMedium": {
      if (param === "zones") {
        try {
          if (noToken) throw new Error("请填写令牌");
          const zones = await api.getZones();
          Storage.set(CACHE_KEY, { zones });
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <ZoneStatusWidget zones={zones} />
            </Button>
          );
        } catch (e) {
          const cached = presentCacheOrThrow(e);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <ZoneStatusWidget zones={cached.zones} />
            </Button>
          );
        }
      } else if (param && param !== "zones") {
        try {
          if (noToken) throw new Error("请填写令牌");
          const zones = await api.getZones();
          const zone = zones.find((z: any) => z.name === param);
          if (zone) {
            const now = new Date();
            const tomorrow = new Date(now.getTime() + 86400000);
            const until = tomorrow.toISOString().split("T")[0];
            const since = now.toISOString().split("T")[0];
            const data = await api.getZoneAnalytics(zone.id, since, until);
            Storage.set(CACHE_KEY, { zoneName: zone.name, data });
            Widget.present(
              <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
                <TrafficWidget zoneName={zone.name} data={data} />
              </Button>
            );
          } else {
            const { Text } = await import("scripting");
            Widget.present(<Text>未找到域名: {param}</Text>);
          }
        } catch (e) {
          const cached = presentCacheOrThrow(e);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <TrafficWidget zoneName={cached.zoneName} data={cached.data} />
            </Button>
          );
        }
      } else {
        try {
          if (noToken) throw new Error("no token");
          const { all, pages, workers } = await api.getUsage();
          const workerStatus = await api.getWorkerStatus();
          const data = { all, pages, workers, workerStatus };
          Storage.set(CACHE_KEY, data);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <Medium all={all} pages={pages} workers={workers} workerStatus={workerStatus} />
            </Button>
          );
        } catch (e) {
          const cached = presentCacheOrThrow(e);
          Widget.present(
            <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
              <Medium all={cached.all} pages={cached.pages} workers={cached.workers} workerStatus={cached.workerStatus} />
            </Button>
          );
        }
      }
      break;
    }

    case "systemLarge":
    case "systemExtraLarge": {
      try {
        if (noToken) throw new Error("请填写令牌");
        const { all, pages, workers } = await api.getUsage();
        const workerStatus = await api.getWorkerStatus();
        const data = { all, pages, workers, workerStatus };
        Storage.set(CACHE_KEY, data);
        Widget.present(
          <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
            <Large all={all} pages={pages} workers={workers} workerStatus={workerStatus} />
          </Button>
        );
      } catch (e) {
        const cached = presentCacheOrThrow(e);
        Widget.present(
          <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
            <Large all={cached.all} pages={cached.pages} workers={cached.workers} workerStatus={cached.workerStatus} />
          </Button>
        );
      }
      break;
    }

    default:
      throw new Error("未适配的 Widget 尺寸");
  }
})().catch(async (e) => {
  const { Text, VStack, Image, Spacer, HStack } = await import("scripting");
  const errorMsg = String(e).replace("Error: ", "");
  
  if (errorMsg.includes("令牌")) {
    // 特殊处理令牌错误,显示设置提示
    Widget.present(
      <VStack spacing={6} padding={true} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Spacer />
        <HStack spacing={4}>
          <Image
            systemName={"bolt.fill"}
            foregroundStyle={"orange"}
            font={"title3"}
          />
          <Text font={"subheadline"} fontWeight={"semibold"}>CFPanel</Text>
        </HStack>
        <VStack spacing={2}>
          <Image systemName={"gearshape"} foregroundStyle={"orange"} font={"title2"} />
          <Text font={"caption"} foregroundStyle={"secondaryLabel"} multilineTextAlignment={"center"}>
            请先打开应用
          </Text>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"} multilineTextAlignment={"center"}>
            添加 Cloudflare 账号
          </Text>
        </VStack>
        <Spacer />
      </VStack>
    );
  } else {
    Widget.present(
      <VStack spacing={4} padding={true}>
        <Image systemName={"exclamationmark.triangle"} foregroundStyle={"orange"} />
        <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{errorMsg}</Text>
      </VStack>
    );
  }
});
