import {
  Button,
  Gauge,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  ProgressView,
  Script,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useObservable,
} from "scripting"
import { api } from "../util/api"
import { View as SettingView } from "./setting"
import { View as DomainsListView } from "./domains-list"
import { View as WorkersListView } from "./workers-list"
import { View as StorageDatabaseView } from "./storage-database"
import { View as TunnelsView } from "./tunnels"
import { yellow } from "../util/const"

export function View() {
  const dismiss = Navigation.useDismiss();
  return (
    <NavigationStack>
      <StackView dismiss={dismiss} />
    </NavigationStack>
  );
}

function StackView({ dismiss }: { dismiss: () => void }) {
  const data = useObservable<any>(null);
  const accountLabel = useObservable<string>(api.getActiveAccountLabel());

  async function fetchData() {
    if (!api.token) {
      await Navigation.present(<SettingView />);
      accountLabel.setValue(api.getActiveAccountLabel());
      if (!api.token) return;
      await fetchData();
      return;
    }
    try {
      accountLabel.setValue(api.getActiveAccountLabel());
      const r = await api.getUsage();
      if (r) data.setValue(r);
    } catch (e) {
      await Dialog.alert({ message: "获取数据失败，请检查账号信息" });
      const prevId = api.getActiveAccountId();
      await Navigation.present(<SettingView />);
      accountLabel.setValue(api.getActiveAccountLabel());
      if (api.token) {
        if (api.getActiveAccountId() !== prevId) {
          data.setValue(null);
        }
        await fetchData();
      }
    }
  }

  async function openSettings() {
    const prevId = api.getActiveAccountId();
    await Navigation.present(<SettingView />);
    const newId = api.getActiveAccountId();
    accountLabel.setValue(api.getActiveAccountLabel());
    if (newId !== prevId) {
      data.setValue(null);
      fetchData();
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  const toolbar = {
    topBarLeading: [<Button title={"关闭"} systemImage={"xmark"} action={dismiss} />],
    topBarTrailing: [
      <Button title={"设置"} systemImage={"gear"} action={openSettings} />,
    ],
  };

  if (data.value === null) {
    return <ProgressView navigationTitle={Script.name} toolbar={toolbar} />;
  }

  const { all, pages, workers } = data.value;
  const safeAll = all > 0 ? all : 1;
  const w = Math.min(workers / safeAll, 1);
  const p = Math.min(pages / safeAll, 1);
  const wPercent = (w * 100).toFixed(2) + "%";
  const pPercent = (p * 100).toFixed(2) + "%";
  return (
    <List navigationTitle={Script.name} toolbar={toolbar} refreshable={fetchData}>
          {accountLabel.value ? (
            <Section>
              <HStack padding={{ vertical: 4 }}>
                <Image systemName={"person.circle"} foregroundStyle={yellow} />
                <Text font={"subheadline"} foregroundStyle={"secondaryLabel"}>
                  {accountLabel.value}
                </Text>
                <Spacer />
                {data.value?.planName ? (
                  <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                    {data.value.planName}
                  </Text>
                ) : null}
              </HStack>
            </Section>
          ) : null}
          <Section title={"Workers"}>
            <HStack>
              <Gauge
                gaugeStyle={"accessoryCircularCapacity"}
                value={w}
                label={
                  <Image
                    systemName={"bolt.fill"}
                    fontWeight={"semibold"}
                    imageScale={"small"}
                    foregroundStyle={yellow}
                  />
                }
              />
              <Spacer />
              <VStack alignment={"trailing"}>
                <Text font={"headline"}>{workers + "/" + all}</Text>
                <Text font={"subheadline"} foregroundStyle={"secondaryLabel"}>
                  {wPercent}
                </Text>
              </VStack>
            </HStack>
          </Section>
          <Section title={"Pages"}>
            <HStack>
              <Gauge
                gaugeStyle={"accessoryCircularCapacity"}
                value={p}
                label={
                  <Image
                    systemName={"square.stack.3d.forward.dottedline"}
                    fontWeight={"semibold"}
                    imageScale={"small"}
                    foregroundStyle={yellow}
                  />
                }
              />
              <Spacer />
              <VStack alignment={"trailing"}>
                <Text font={"headline"}>{pages + "/" + all}</Text>
                <Text font={"subheadline"} foregroundStyle={"secondaryLabel"}>
                  {pPercent}
                </Text>
              </VStack>
            </HStack>
          </Section>
          <Section title={"管理"}>
            <Button
              action={() => Navigation.present(<DomainsListView />)}
              buttonStyle={"plain"}
            >
              <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"globe"} foregroundStyle={yellow} />
                <Text>域名与 DNS 管理</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
            <Button
              action={() => Navigation.present(<WorkersListView />)}
              buttonStyle={"plain"}
            >
              <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"bolt.fill"} foregroundStyle={yellow} />
                <Text>Workers 管理</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
            <Button
              action={() => Navigation.present(<StorageDatabaseView />)}
              buttonStyle={"plain"}
            >
              <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"externaldrive.connected.to.line.below"} foregroundStyle={yellow} />
                <Text>存储与数据库</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
            <Button
              action={() => Navigation.present(<TunnelsView />)}
              buttonStyle={"plain"}
            >
              <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"point.3.connected.trianglepath.dotted"} foregroundStyle={yellow} />
                <Text>Tunnels 管理</Text>
                <Spacer />
                <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} />
              </HStack>
            </Button>
          </Section>
        </List>
  );
}
