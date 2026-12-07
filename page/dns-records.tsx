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
  TextField,
  Toggle,
  VStack,
  useEffect,
  useObservable,
} from "scripting"
import { api, DnsRecord, DnsRecordInput } from "../util/api"
import { yellow } from "../util/const"
import { recordsToCsv, recordsToBindFormat } from "../util/dns-export"
import { parseCsv, parseBindFormat } from "../util/dns-import"

const DNS_TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SRV", "CAA"]
const DNS_IMPORT_BATCH_SIZE = 8

async function importDnsRecordsInBatches(
  zoneId: string,
  parsed: DnsRecordInput[]
): Promise<{ success: number; fail: number }> {
  let success = 0
  let fail = 0

  for (let i = 0; i < parsed.length; i += DNS_IMPORT_BATCH_SIZE) {
    const batch = parsed.slice(i, i + DNS_IMPORT_BATCH_SIZE)
    const results = await Promise.allSettled(
      batch.map((record: DnsRecordInput) => api.createDnsRecord(zoneId, record))
    )
    for (const result of results) {
      if (result.status === "fulfilled") {
        success++
      } else {
        fail++
      }
    }
  }

  return { success, fail }
}

export function View({ zoneId, zoneName }: { zoneId: string; zoneName: string }) {
  const dismiss = Navigation.useDismiss()
  const records = useObservable<DnsRecord[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchRecords() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const result = await api.getDnsRecords(zoneId)
      records.setValue(result)
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "获取 DNS 记录失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchRecords()
  }, [])

  return (
    <NavigationStack>
      <RecordListView
        zoneId={zoneId}
        records={records}
        loading={loading}
        error={error}
        fetchRecords={fetchRecords}
        navigationTitle={zoneName}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button
              title={"更多"}
              systemImage={"ellipsis.circle"}
              action={async () => {
                const actionIndex = await Dialog.actionSheet({
                  title: "导入 / 导出",
                  actions: [
                    { label: "导出 CSV" },
                    { label: "导出 BIND" },
                    { label: "导入 CSV" },
                    { label: "导入 BIND" },
                  ],
                })
                if (actionIndex === 0) {
                  const csv = recordsToCsv(records.value, zoneName)
                  Pasteboard.setString(csv)
                  Dialog.alert({ message: `已导出 ${records.value.length} 条记录到剪贴板 (CSV)` })
                } else if (actionIndex === 1) {
                  const bind = recordsToBindFormat(records.value, zoneName)
                  Pasteboard.setString(bind)
                  Dialog.alert({ message: `已导出 ${records.value.length} 条记录到剪贴板 (BIND)` })
                } else if (actionIndex === 2) {
                  try {
                    const files = await DocumentPicker.pickFiles({ types: ["public.comma-separated-values-text", "public.plain-text"] })
                    if (!files || files.length === 0) return
                    const content = await FileManager.readAsString(files[0])
                    const parsed = parseCsv(content)
                    if (parsed.length === 0) {
                      Dialog.alert({ message: "未解析到有效记录" })
                      return
                    }
                    const confirmed = await Dialog.confirm({
                      title: "确认导入",
                      message: `解析到 ${parsed.length} 条 DNS 记录，确定导入吗？`,
                      cancelLabel: "取消",
                      confirmLabel: "导入",
                    })
                    if (!confirmed) return
                    const { success, fail } = await importDnsRecordsInBatches(zoneId, parsed)
                    Dialog.alert({ message: `导入完成：成功 ${success} 条，失败 ${fail} 条` })
                    fetchRecords()
                  } catch (e) {
                    Dialog.alert({ message: e instanceof Error ? e.message : "导入失败" })
                  }
                } else if (actionIndex === 3) {
                  try {
                    const files = await DocumentPicker.pickFiles({ types: ["public.plain-text"] })
                    if (!files || files.length === 0) return
                    const content = await FileManager.readAsString(files[0])
                    const parsed = parseBindFormat(content, zoneName)
                    if (parsed.length === 0) {
                      Dialog.alert({ message: "未解析到有效记录" })
                      return
                    }
                    const confirmed = await Dialog.confirm({
                      title: "确认导入",
                      message: `解析到 ${parsed.length} 条 DNS 记录，确定导入吗？`,
                      cancelLabel: "取消",
                      confirmLabel: "导入",
                    })
                    if (!confirmed) return
                    const { success, fail } = await importDnsRecordsInBatches(zoneId, parsed)
                    Dialog.alert({ message: `导入完成：成功 ${success} 条，失败 ${fail} 条` })
                    fetchRecords()
                  } catch (e) {
                    Dialog.alert({ message: e instanceof Error ? e.message : "导入失败" })
                  }
                }
              }}
            />,
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(
                  <DnsRecordEditor
                    zoneId={zoneId}
                    zoneName={zoneName}
                    onSave={fetchRecords}
                  />
                )
              }
            />,
          ],
        }}
      />
    </NavigationStack>
  )
}

interface RecordListViewProps {
  zoneId: string
  records: { value: DnsRecord[] }
  loading: { value: boolean }
  error: { value: string | null }
  fetchRecords: () => Promise<void>
}

function RecordListView({
  zoneId,
  records,
  loading,
  error,
  fetchRecords,
}: RecordListViewProps) {
  if (loading.value) {
    return <ProgressView />
  }

  if (error.value) {
    return (
      <VStack padding={20} spacing={10}>
        <Text foregroundStyle={"red"}>{error.value}</Text>
        <Button title={"重试"} action={fetchRecords} />
      </VStack>
    )
  }

  if (records.value.length === 0) {
    return (
      <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Image systemName={"list.bullet.rectangle"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
        <Text foregroundStyle={"secondaryLabel"}>暂无 DNS 记录</Text>
      </VStack>
    )
  }

  // Group records by type
  const grouped: Record<string, DnsRecord[]> = {}
  for (const record of records.value) {
    if (!grouped[record.type]) {
      grouped[record.type] = []
    }
    grouped[record.type].push(record)
  }

  const typeOrder = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SRV", "CAA"]
  const sortedTypes = Object.keys(grouped).sort((a, b) => {
    const ia = typeOrder.indexOf(a)
    const ib = typeOrder.indexOf(b)
    const sa = ia === -1 ? 999 : ia
    const sb = ib === -1 ? 999 : ib
    return sa - sb
  })

  return (
    <List refreshable={fetchRecords}>
      {sortedTypes.map((type: string) => (
        <Section key={type} title={`${type} 记录 (${grouped[type].length})`}>
          {grouped[type].map((record: DnsRecord) => (
            <DnsRecordRow
              key={record.id}
              record={record}
              zoneId={zoneId}
              onRefresh={fetchRecords}
            />
          ))}
        </Section>
      ))}
    </List>
  )
}

interface DnsRecordRowProps {
  record: DnsRecord
  zoneId: string
  onRefresh: () => Promise<void>
}

function DnsRecordRow({ record, zoneId, onRefresh }: DnsRecordRowProps) {
  const ttlText = record.ttl === 1 ? "自动" : `${record.ttl}s`

  return (
    <Button
      buttonStyle={"plain"}
      action={async () => {
        const actionIndex = await Dialog.actionSheet({
          title: record.name,
          message: `${record.type} → ${record.content}`,
          actions: [
            { label: "编辑" },
            { label: "删除", destructive: true },
          ],
        })
        if (actionIndex === 0) {
          await Navigation.present(
            <DnsRecordEditor
              zoneId={zoneId}
              zoneName={""}
              existingRecord={record}
              onSave={onRefresh}
            />
          )
        } else if (actionIndex === 1) {
          const confirmed = await Dialog.confirm({
            title: "确认删除",
            message: `确定要删除 ${record.type} 记录 "${record.name}" 吗？`,
            cancelLabel: "取消",
            confirmLabel: "删除",
          })
          if (confirmed) {
            try {
              await api.deleteDnsRecord(zoneId, record.id)
              await onRefresh()
            } catch (e) {
              Dialog.alert({
                message: e instanceof Error ? e.message : "删除失败",
              })
            }
          }
        }
      }}
    >
      <VStack alignment={"leading"} spacing={4} padding={{ vertical: 6 }}>
        <HStack>
          <Text font={"subheadline"} bold lineLimit={1}>
            {record.name}
          </Text>
          <Spacer />
          {record.proxied && (
            <Image
              systemName={"shield.checkered"}
              font={"caption"}
              foregroundStyle={yellow}
            />
          )}
        </HStack>
        <Text font={"caption"} foregroundStyle={"secondaryLabel"} lineLimit={1}>
          {record.content}
        </Text>
        <HStack spacing={12}>
          <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
            TTL: {ttlText}
          </Text>
          {record.priority !== undefined && (
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
              优先级: {record.priority}
            </Text>
          )}
          <Spacer />
          <Text font={"caption2"} foregroundStyle={"quaternaryLabel"}>
            {new Date(record.modified_on).toLocaleDateString("zh-CN")}
          </Text>
        </HStack>
      </VStack>
    </Button>
  )
}

interface DnsRecordEditorProps {
  zoneId: string
  zoneName: string
  existingRecord?: DnsRecord
  onSave?: () => Promise<void>
}

function DnsRecordEditor({
  zoneId,
  zoneName,
  existingRecord,
  onSave,
}: DnsRecordEditorProps) {
  const dismiss = Navigation.useDismiss()
  const isEdit = !!existingRecord

  const recordType = useObservable<string>(existingRecord?.type || "A")
  const name = useObservable<string>(existingRecord?.name || "")
  const content = useObservable<string>(existingRecord?.content || "")
  const ttl = useObservable<string>(
    existingRecord ? (existingRecord.ttl === 1 ? "1" : String(existingRecord.ttl)) : "1"
  )
  const proxied = useObservable<boolean>(existingRecord?.proxied ?? false)
  const priority = useObservable<string>(
    existingRecord?.priority !== undefined ? String(existingRecord.priority) : "10"
  )
  const saving = useObservable<boolean>(false)

  const showProxied = recordType.value === "A" || recordType.value === "AAAA" || recordType.value === "CNAME"
  const showPriority = recordType.value === "MX" || recordType.value === "SRV"

  async function handleSave() {
    if (!name.value.trim()) {
      Dialog.alert({ message: "请输入记录名称" })
      return
    }
    if (!content.value.trim()) {
      Dialog.alert({ message: "请输入记录值" })
      return
    }

    const input: DnsRecordInput = {
      type: recordType.value,
      name: name.value.trim(),
      content: content.value.trim(),
      ttl: parseInt(ttl.value) || 1,
      proxied: showProxied ? proxied.value : false,
    }

    if (showPriority) {
      input.priority = parseInt(priority.value) || 10
    }

    try {
      saving.setValue(true)
      if (isEdit && existingRecord) {
        await api.updateDnsRecord(zoneId, existingRecord.id, input)
      } else {
        await api.createDnsRecord(zoneId, input)
      }
      if (onSave) await onSave()
      dismiss()
    } catch (e) {
      Dialog.alert({
        message: e instanceof Error ? e.message : "保存失败",
      })
    } finally {
      saving.setValue(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={isEdit ? "编辑 DNS 记录" : "添加 DNS 记录"}
        toolbar={{
          cancellationAction: [
            <Button title={"取消"} action={dismiss} />,
          ],
          confirmationAction: [
            saving.value ? (
              <ProgressView />
            ) : (
              <Button title={"保存"} action={handleSave} />
            ),
          ],
        }}
      >
        <Section title={"记录类型"}>
          <Picker title={"类型"} value={recordType}>
            {DNS_TYPES.map((t: string) => (
              <Text key={t} tag={t}>
                {t}
              </Text>
            ))}
          </Picker>
        </Section>

        <Section title={"记录信息"}>
          <TextField title={"名称"} value={name} prompt={getNamePlaceholder(recordType.value)} />
          <TextField title={"内容"} value={content} prompt={getContentPlaceholder(recordType.value)} />
        </Section>

        <Section title={"设置"}>
          <Picker title={"TTL"} value={ttl}>
            <Text tag={"1"}>自动</Text>
            <Text tag={"60"}>1 分钟</Text>
            <Text tag={"300"}>5 分钟</Text>
            <Text tag={"600"}>10 分钟</Text>
            <Text tag={"900"}>15 分钟</Text>
            <Text tag={"1800"}>30 分钟</Text>
            <Text tag={"3600"}>1 小时</Text>
            <Text tag={"7200"}>2 小时</Text>
            <Text tag={"18000"}>5 小时</Text>
            <Text tag={"43200"}>12 小时</Text>
            <Text tag={"86400"}>1 天</Text>
          </Picker>

          {showProxied && (
            <Toggle title={"代理 (Proxied)"} value={proxied} />
          )}

          {showPriority && (
            <TextField title={"优先级"} value={priority} prompt={"例如: 10"} />
          )}
        </Section>
      </List>
    </NavigationStack>
  )
}

function getNamePlaceholder(type: string): string {
  switch (type) {
    case "A":
    case "AAAA":
      return "例如: @ 或 sub"
    case "CNAME":
      return "例如: www"
    case "MX":
      return "例如: @"
    case "TXT":
      return "例如: @ 或 _dmarc"
    default:
      return "记录名称"
  }
}

function getContentPlaceholder(type: string): string {
  switch (type) {
    case "A":
      return "例如: 192.168.1.1"
    case "AAAA":
      return "例如: 2001:db8::1"
    case "CNAME":
      return "例如: example.com"
    case "MX":
      return "例如: mail.example.com"
    case "TXT":
      return "例如: v=spf1 include:..."
    default:
      return "记录值"
  }
}
