import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Picker,
  ProgressView,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useObservable,
} from "scripting";
import { api, SslSetting, CertificatePack } from "../util/api";
import { yellow } from "../util/const";

const SSL_MODES = [
  { value: "off", label: "关闭", desc: "不加密，所有流量以明文传输" },
  { value: "flexible", label: "灵活", desc: "浏览器到 Cloudflare 加密，Cloudflare 到源站不加密" },
  { value: "full", label: "完全", desc: "端到端加密，但不验证源站证书" },
  { value: "strict", label: "完全（严格）", desc: "端到端加密，验证源站证书" },
];

export function View({ zoneId, zoneName }: { zoneId: string; zoneName: string }) {
  const dismiss = Navigation.useDismiss();
  const sslSetting = useObservable<SslSetting | null>(null);
  const certs = useObservable<CertificatePack[]>([]);
  const loading = useObservable<boolean>(true);
  const error = useObservable<string | null>(null);
  const saving = useObservable<boolean>(false);
  const selectedMode = useObservable<string>("");

  async function fetchData() {
    try {
      loading.setValue(true);
      error.setValue(null);
      const [ssl, certPacks] = await Promise.all([
        api.getSslSetting(zoneId),
        api.getCertificatePacks(zoneId),
      ]);
      sslSetting.setValue(ssl);
      selectedMode.setValue(ssl.value);
      certs.setValue(certPacks);
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "获取 SSL 设置失败");
    } finally {
      loading.setValue(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  async function handleModeChange(value: string) {
    selectedMode.setValue(value);
    try {
      saving.setValue(true);
      await api.updateSslSetting(zoneId, value);
      await fetchData();
      Dialog.alert({ message: "SSL 模式已更新" });
    } catch (e) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "更新 SSL 模式失败",
      });
      if (sslSetting.value) {
        selectedMode.setValue(sslSetting.value.value);
      }
    } finally {
      saving.setValue(false);
    }
  }

  if (loading.value) {
    return (
      <NavigationStack>
        <ProgressView
          navigationTitle={"SSL/TLS"}
          toolbar={{
            topBarLeading: [
              <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
            ],
          }}
        />
      </NavigationStack>
    );
  }

  if (error.value) {
    return (
      <NavigationStack>
        <VStack
          padding={20}
          spacing={10}
          navigationTitle={"SSL/TLS"}
          toolbar={{
            topBarLeading: [
              <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
            ],
          }}
        >
          <Text foregroundStyle={"red"}>{error.value}</Text>
          <Button title={"重试"} action={fetchData} />
        </VStack>
      </NavigationStack>
    );
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"SSL/TLS"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
        }}
        refreshable={fetchData}
      >
        <Section title={"加密模式"}>
                  <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                    {SSL_MODES.find((m) => m.value === selectedMode.value)?.desc || ""}
                  </Text>
                  {saving.value ? (
                    <HStack padding={{ vertical: 8 }}>
                      <ProgressView />
                      <Text foregroundStyle={"secondaryLabel"}>更新中...</Text>
                    </HStack>
                  ) : (
                    <Picker
                      title={"SSL 模式"}
                      value={selectedMode.value}
                      onChanged={handleModeChange}
                    >
                      {SSL_MODES.map((mode) => (
                        <Text key={mode.value} tag={mode.value}>
                          {mode.label}
                        </Text>
                      ))}
                    </Picker>
                  )}
                </Section>
        <Section title={`证书包 (${certs.value.length})`}>
          {certs.value.length === 0 ? (
            <Text foregroundStyle={"secondaryLabel"} padding={{ vertical: 8 }}>
              暂无证书包
            </Text>
          ) : (
            certs.value.map((cert: CertificatePack) => (
              <VStack key={cert.id} alignment={"leading"} spacing={4} padding={{ vertical: 6 }}>
                <HStack>
                  <Text font={"subheadline"} bold>{cert.type}</Text>
                  <Spacer />
                  <Text
                    font={"caption2"}
                    foregroundStyle={cert.status === "active" ? "green" : ("orange" as any)}
                    bold
                  >
                    {cert.status === "active" ? "活跃" : cert.status}
                  </Text>
                </HStack>
                <Text font={"caption"} foregroundStyle={"secondaryLabel"} lineLimit={2}>
                  {cert.hosts.join(", ")}
                </Text>
                <HStack spacing={12}>
                  <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
                    有效期: {cert.validity_days} 天
                  </Text>
                  <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
                    CA: {cert.certificate_authority}
                  </Text>
                </HStack>
              </VStack>
            ))
          )}
        </Section>
      </List>
    </NavigationStack>
  );
}
