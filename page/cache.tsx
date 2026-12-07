import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  useObservable,
} from "scripting"
import { api } from "../util/api"
import { yellow } from "../util/const"

export function View({ zoneId, zoneName }: { zoneId: string; zoneName: string }) {
  const dismiss = Navigation.useDismiss()
  const purging = useObservable<boolean>(false)
  const urlInput = useObservable<string>("")
  const urlList = useObservable<string[]>([])
  const purgingFiles = useObservable<boolean>(false)

  async function handlePurgeAll(): Promise<void> {
    const confirmed = await Dialog.confirm({
      title: "清除所有缓存",
      message: `确定要清除 ${zoneName} 的所有缓存吗？这将导致所有资源重新从源站获取。`,
      cancelLabel: "取消",
      confirmLabel: "清除",
    })
    if (!confirmed) return

    try {
      purging.setValue(true)
      await api.purgeAllCache(zoneId)
      Dialog.alert({ message: "全站缓存已清除" })
    } catch (e: unknown) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "清除缓存失败",
      })
    } finally {
      purging.setValue(false)
    }
  }

  function addUrl(): void {
    const url = urlInput.value.trim()
    if (!url) {
      Dialog.alert({ message: "请输入 URL" })
      return
    }
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      Dialog.alert({ message: "URL 必须以 http:// 或 https:// 开头" })
      return
    }
    if (urlList.value.includes(url)) {
      Dialog.alert({ message: "URL 已在列表中" })
      return
    }
    urlList.setValue([...urlList.value, url])
    urlInput.setValue("")
  }

  function removeUrl(index: number): void {
    const updated = [...urlList.value]
    updated.splice(index, 1)
    urlList.setValue(updated)
  }

  async function handlePurgeFiles(): Promise<void> {
    if (urlList.value.length === 0) {
      Dialog.alert({ message: "请先添加要清除的 URL" })
      return
    }

    try {
      purgingFiles.setValue(true)
      await api.purgeFileCache(zoneId, urlList.value)
      Dialog.alert({ message: `已清除 ${urlList.value.length} 个 URL 的缓存` })
      urlList.setValue([])
    } catch (e: unknown) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "清除缓存失败",
      })
    } finally {
      purgingFiles.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"缓存管理"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
        }}
      >
        <Section title={"清除所有缓存"}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            清除全站缓存后，所有资源将从源站重新获取，可能短暂影响网站性能。
          </Text>
          {purging.value ? (
            <HStack padding={{ vertical: 8 }}>
              <ProgressView />
              <Text foregroundStyle={"secondaryLabel"}>清除中...</Text>
            </HStack>
          ) : (
            <Button action={handlePurgeAll} buttonStyle={"plain"}>
              <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                <Image systemName={"trash"} foregroundStyle={"red"} />
                <Text foregroundStyle={"red"}>清除全站缓存</Text>
              </HStack>
            </Button>
          )}
        </Section>

        <Section title={"按 URL 清除"}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            输入完整 URL（含协议），每次最多 30 个。
          </Text>
          <HStack spacing={8}>
            <TextField title={"URL"} value={urlInput} prompt={"https://example.com/path"} />
            <Button action={addUrl} buttonStyle={"plain"}>
              <Image systemName={"plus.circle.fill"} foregroundStyle={yellow} />
            </Button>
          </HStack>

          {urlList.value.map((url: string, index: number) => (
            <HStack key={index} padding={{ vertical: 2 }}>
              <Text font={"caption"} lineLimit={1}>{url}</Text>
              <Spacer />
              <Button action={() => removeUrl(index)} buttonStyle={"plain"}>
                <Image systemName={"minus.circle.fill"} foregroundStyle={"red"} font={"caption"} />
              </Button>
            </HStack>
          ))}

          {urlList.value.length > 0 && (
            purgingFiles.value ? (
              <HStack padding={{ vertical: 8 }}>
                <ProgressView />
                <Text foregroundStyle={"secondaryLabel"}>清除中...</Text>
              </HStack>
            ) : (
              <Button action={handlePurgeFiles} buttonStyle={"plain"}>
                <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
                  <Image systemName={"arrow.triangle.2.circlepath"} foregroundStyle={yellow} />
                  <Text foregroundStyle={yellow}>
                    清除 {urlList.value.length} 个 URL 缓存
                  </Text>
                </HStack>
              </Button>
            )
          )}
        </Section>
      </List>
    </NavigationStack>
  )
}