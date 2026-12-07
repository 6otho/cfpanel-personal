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
  VStack,
  useEffect,
  useObservable,
} from "scripting"
import { api, PageRule, PageRuleAction, PageRuleInput } from "../util/api"
import { yellow } from "../util/const"

interface ActionOption {
  id: string
  label: string
  hasValue: boolean
  valueType: string
}

const ACTION_OPTIONS: ActionOption[] = [
  { id: "forwarding_url", label: "转发 URL", hasValue: true, valueType: "url" },
  { id: "always_use_https", label: "始终使用 HTTPS", hasValue: false, valueType: "" },
  { id: "ssl", label: "SSL", hasValue: true, valueType: "ssl" },
  { id: "cache_level", label: "缓存级别", hasValue: true, valueType: "cache_level" },
  { id: "browser_cache_ttl", label: "浏览器缓存 TTL", hasValue: true, valueType: "number" },
  { id: "edge_cache_ttl", label: "边缘缓存 TTL", hasValue: true, valueType: "number" },
  { id: "always_online", label: "始终在线", hasValue: true, valueType: "on_off" },
  { id: "email_obfuscation", label: "邮箱地址混淆", hasValue: true, valueType: "on_off" },
  { id: "automatic_https_rewrites", label: "自动 HTTPS 重写", hasValue: true, valueType: "on_off" },
  { id: "browser_check", label: "浏览器完整性检查", hasValue: true, valueType: "on_off" },
  { id: "security_level", label: "安全级别", hasValue: true, valueType: "security_level" },
  { id: "disable_apps", label: "禁用 Apps", hasValue: false, valueType: "" },
  { id: "disable_performance", label: "禁用性能", hasValue: false, valueType: "" },
  { id: "disable_security", label: "禁用安全", hasValue: false, valueType: "" },
  { id: "rocket_loader", label: "Rocket Loader", hasValue: true, valueType: "on_off" },
]

const SSL_OPTIONS = ["off", "flexible", "full", "strict"]
const SSL_LABELS: Record<string, string> = {
  off: "关闭",
  flexible: "灵活",
  full: "完全",
  strict: "完全（严格）",
}

const CACHE_LEVEL_OPTIONS = ["bypass", "basic", "simplified", "aggressive", "cache_everything"]
const CACHE_LEVEL_LABELS: Record<string, string> = {
  bypass: "绕过",
  basic: "基本",
  simplified: "简化",
  aggressive: "标准",
  cache_everything: "缓存所有内容",
}

const SECURITY_LEVEL_OPTIONS = ["off", "essentially_off", "low", "medium", "high", "under_attack"]
const SECURITY_LEVEL_LABELS: Record<string, string> = {
  off: "关闭",
  essentially_off: "基本关闭",
  low: "低",
  medium: "中",
  high: "高",
  under_attack: "我正受到攻击！",
}

function getActionLabel(actionId: string): string {
  const opt = ACTION_OPTIONS.find((o) => o.id === actionId)
  return opt?.label || actionId
}

function getActionValueLabel(actionId: string, value: any): string {
  if (actionId === "ssl") return SSL_LABELS[value] || value
  if (actionId === "cache_level") return CACHE_LEVEL_LABELS[value] || value
  if (actionId === "security_level") return SECURITY_LEVEL_LABELS[value] || value
  if (value === "on") return "开启"
  if (value === "off") return "关闭"
  return String(value)
}

function getDefaultValue(actionId: string, valueType: string): any {
  if (actionId === "forwarding_url") return { status_code: 301, url: "" }
  if (valueType === "ssl") return "full"
  if (valueType === "cache_level") return "aggressive"
  if (valueType === "security_level") return "medium"
  if (valueType === "on_off") return "on"
  if (valueType === "number") return 3600
  return undefined
}

function formatActionsText(actions: PageRuleAction[]): string {
  return actions
    .map((a: PageRuleAction) => {
      const label = getActionLabel(a.id)
      if (a.id === "forwarding_url") {
        const statusCode = a.value?.status_code || ""
        const url = a.value?.url || ""
        return `${label} (${statusCode}) → ${url}`
      }
      if (a.value !== undefined && a.value !== null) {
        if (typeof a.value === "object") return label
        return `${label}: ${getActionValueLabel(a.id, a.value)}`
      }
      return label
    })
    .join(", ")
}

// ---- Main View ----

export function View({ zoneId, zoneName }: { zoneId: string; zoneName: string }) {
  const dismiss = Navigation.useDismiss()
  const rules = useObservable<PageRule[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchRules() {
    try {
      loading.setValue(true)
      error.setValue(null)
      const result = await api.getPageRules(zoneId)
      result.sort((a: PageRule, b: PageRule) => a.priority - b.priority)
      rules.setValue(result)
    } catch (e) {
      error.setValue(e instanceof Error ? e.message : "获取页面规则失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchRules()
  }, [])

  return (
    <NavigationStack>
      <RuleListView
        zoneId={zoneId}
        zoneName={zoneName}
        rules={rules}
        loading={loading}
        error={error}
        fetchRules={fetchRules}
        navigationTitle={"页面规则"}
        toolbar={{
          topBarLeading: [
            <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(
                  <PageRuleEditor
                    zoneId={zoneId}
                    zoneName={zoneName}
                    onSave={fetchRules}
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

// ---- Rule List ----

interface RuleListViewProps {
  zoneId: string
  zoneName: string
  rules: { value: PageRule[] }
  loading: { value: boolean }
  error: { value: string | null }
  fetchRules: () => Promise<void>
}

function RuleListView({
  zoneId,
  zoneName,
  rules,
  loading,
  error,
  fetchRules,
}: RuleListViewProps) {
  if (loading.value) {
    return <ProgressView />
  }

  if (error.value) {
    return (
      <VStack padding={20} spacing={10}>
        <Text foregroundStyle={"red"}>{error.value}</Text>
        <Button title={"重试"} action={fetchRules} />
      </VStack>
    )
  }

  if (rules.value.length === 0) {
    return (
      <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Image systemName={"doc.text.magnifyingglass"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
        <Text foregroundStyle={"secondaryLabel"}>暂无页面规则</Text>
      </VStack>
    )
  }

  return (
    <List refreshable={fetchRules}>
      <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>优先级数字越小越优先执行。点击规则可编辑、删除或调整优先级。</Text>}>
        {rules.value.map((rule: PageRule, index: number) => (
          <PageRuleRow
            key={rule.id}
            rule={rule}
            index={index}
            total={rules.value.length}
            zoneId={zoneId}
            zoneName={zoneName}
            onRefresh={fetchRules}
          />
        ))}
      </Section>
    </List>
  )
}

// ---- Rule Row ----

interface PageRuleRowProps {
  rule: PageRule
  index: number
  total: number
  zoneId: string
  zoneName: string
  onRefresh: () => Promise<void>
}

function PageRuleRow({ rule, index, total, zoneId, zoneName, onRefresh }: PageRuleRowProps) {
  const urlPattern = rule.targets?.[0]?.constraint?.value || "未知"
  const actionsText = formatActionsText(rule.actions)
  const isActive = rule.status === "active"

  async function handleAction() {
    const actions: { label: string; destructive?: boolean }[] = [
      { label: "编辑" },
    ]
    if (index > 0) {
      actions.push({ label: "⬆ 上移优先级" })
    }
    if (index < total - 1) {
      actions.push({ label: "⬇ 下移优先级" })
    }
    actions.push({ label: isActive ? "禁用" : "启用" })
    actions.push({ label: "删除", destructive: true })

    const actionIndex = await Dialog.actionSheet({
      title: `规则 #${rule.priority}`,
      message: urlPattern,
      actions,
    })

    let idx = 0

    // 编辑
    if (actionIndex === idx) {
      await Navigation.present(
        <PageRuleEditor
          zoneId={zoneId}
          zoneName={zoneName}
          existingRule={rule}
          onSave={onRefresh}
        />
      )
      return
    }
    idx++

    // 上移优先级
    if (index > 0) {
      if (actionIndex === idx) {
        await changePriority(zoneId, rule, rule.priority - 1, onRefresh)
        return
      }
      idx++
    }

    // 下移优先级
    if (index < total - 1) {
      if (actionIndex === idx) {
        await changePriority(zoneId, rule, rule.priority + 1, onRefresh)
        return
      }
      idx++
    }

    // 启用/禁用
    if (actionIndex === idx) {
      try {
        const updatedRule: PageRuleInput = {
          targets: rule.targets,
          actions: rule.actions,
          priority: rule.priority,
          status: isActive ? "disabled" : "active",
        }
        await api.updatePageRule(zoneId, rule.id, updatedRule)
        await onRefresh()
      } catch (e) {
        Dialog.alert({
          message: e instanceof Error ? e.message : "操作失败",
        })
      }
      return
    }
    idx++

    // 删除
    if (actionIndex === idx) {
      const confirmed = await Dialog.confirm({
        title: "确认删除",
        message: `确定要删除页面规则 "${urlPattern}" 吗？`,
        cancelLabel: "取消",
        confirmLabel: "删除",
      })
      if (confirmed) {
        try {
          await api.deletePageRule(zoneId, rule.id)
          await onRefresh()
        } catch (e) {
          Dialog.alert({
            message: e instanceof Error ? e.message : "删除失败",
          })
        }
      }
    }
  }

  return (
    <Button buttonStyle={"plain"} action={handleAction}>
      <VStack alignment={"leading"} spacing={4} padding={{ vertical: 6 }}>
        <HStack>
          <HStack spacing={6}>
            <Text
              font={"caption2"}
              foregroundStyle={"white"}
              bold
              padding={{ horizontal: 6, vertical: 2 }}
              background={isActive ? yellow : "gray"}
              clipShape={"capsule"}
            >
              {isActive ? "活跃" : "禁用"}
            </Text>
            <Text font={"caption"} foregroundStyle={"secondaryLabel"} bold>
              #{rule.priority}
            </Text>
          </HStack>
          <Spacer />
          <Image systemName={"chevron.right"} font={"caption"} foregroundStyle={"tertiaryLabel"} />
        </HStack>
        <Text font={"subheadline"} bold lineLimit={1}>
          {urlPattern}
        </Text>
        <Text font={"caption"} foregroundStyle={"secondaryLabel"} lineLimit={2}>
          {actionsText}
        </Text>
      </VStack>
    </Button>
  )
}

async function changePriority(
  zoneId: string,
  rule: PageRule,
  newPriority: number,
  onRefresh: () => Promise<void>
): Promise<void> {
  try {
    const updatedRule: PageRuleInput = {
      targets: rule.targets,
      actions: rule.actions,
      priority: newPriority,
      status: rule.status,
    }
    await api.updatePageRule(zoneId, rule.id, updatedRule)
    await onRefresh()
  } catch (e) {
    Dialog.alert({
      message: e instanceof Error ? e.message : "调整优先级失败",
    })
  }
}

// ---- Editor ----

interface PageRuleEditorProps {
  zoneId: string
  zoneName: string
  existingRule?: PageRule
  onSave?: () => Promise<void>
}

function PageRuleEditor({
  zoneId,
  zoneName,
  existingRule,
  onSave,
}: PageRuleEditorProps) {
  const dismiss = Navigation.useDismiss()
  const isEdit = !!existingRule

  const urlPattern = useObservable<string>(
    existingRule?.targets?.[0]?.constraint?.value || ""
  )
  const status = useObservable<string>(existingRule?.status || "active")
  const priority = useObservable<string>(
    existingRule?.priority !== undefined ? String(existingRule.priority) : "1"
  )
  const saving = useObservable<boolean>(false)
  const actionsList = useObservable<PageRuleAction[]>(
    existingRule?.actions ? [...existingRule.actions] : [{ id: "always_use_https" }]
  )

  async function handleSave() {
    if (!urlPattern.value.trim()) {
      Dialog.alert({ message: "请输入 URL 匹配模式" })
      return
    }
    if (actionsList.value.length === 0) {
      Dialog.alert({ message: "请至少添加一个动作" })
      return
    }

    const input: PageRuleInput = {
      targets: [
        {
          target: "url",
          constraint: {
            operator: "matches",
            value: urlPattern.value.trim(),
          },
        },
      ],
      actions: actionsList.value,
      priority: parseInt(priority.value) || 1,
      status: status.value,
    }

    try {
      saving.setValue(true)
      if (isEdit && existingRule) {
        await api.updatePageRule(zoneId, existingRule.id, input)
      } else {
        await api.createPageRule(zoneId, input)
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

  function addAction() {
    const usedIds = new Set(actionsList.value.map((a: PageRuleAction) => a.id))
    const available = ACTION_OPTIONS.filter((o) => !usedIds.has(o.id))
    if (available.length === 0) {
      Dialog.alert({ message: "已添加所有可用动作" })
      return
    }
    const first = available[0]
    const newAction: PageRuleAction = { id: first.id }
    if (first.hasValue) {
      newAction.value = getDefaultValue(first.id, first.valueType)
    }
    actionsList.setValue([...actionsList.value, newAction])
  }

  function removeAction(idx: number) {
    const updated = [...actionsList.value]
    updated.splice(idx, 1)
    actionsList.setValue(updated)
  }

  function updateActionAtIndex(idx: number, action: PageRuleAction) {
    const updated = [...actionsList.value]
    updated[idx] = action
    actionsList.setValue(updated)
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={isEdit ? "编辑页面规则" : "添加页面规则"}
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
        <Section header={<Text font={"headline"}>URL 匹配</Text>} footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>使用 * 作为通配符，例如: *example.com/images/*</Text>}>
          <TextField
            title={"URL 模式"}
            value={urlPattern}
            prompt={"例如: *example.com/*"}
          />
        </Section>

        <Section title={"动作 (" + actionsList.value.length + ")"}>
          {actionsList.value.map((action: PageRuleAction, idx: number) => (
                      <ActionEditorRow
                        key={action.id + "-" + idx}
                        action={action}
                        allActions={actionsList.value}
                        onUpdate={(updated: PageRuleAction) => updateActionAtIndex(idx, updated)}
                        onRemove={() => removeAction(idx)}
                      />
                    ))}
          <Button action={addAction} buttonStyle={"plain"}>
            <HStack padding={{ vertical: 4 }}>
              <Image systemName={"plus.circle.fill"} foregroundStyle={yellow} />
              <Text foregroundStyle={yellow}>添加动作</Text>
            </HStack>
          </Button>
        </Section>

        <Section title={"设置"}>
          <Picker title={"状态"} value={status}>
            <Text tag={"active"}>活跃</Text>
            <Text tag={"disabled"}>禁用</Text>
          </Picker>
          <TextField title={"优先级"} value={priority} prompt={"数字越小优先级越高"} />
        </Section>
      </List>
    </NavigationStack>
  )
}

// ---- Action Editor Row ----

interface ActionEditorRowProps {
  action: PageRuleAction
  allActions: PageRuleAction[]
  onUpdate: (action: PageRuleAction) => void
  onRemove: () => void
}

function ActionEditorRow({ action, allActions, onUpdate, onRemove }: ActionEditorRowProps) {
  const usedIds = new Set(allActions.map((a: PageRuleAction) => a.id))
  const availableOptions = ACTION_OPTIONS.filter(
    (o) => o.id === action.id || !usedIds.has(o.id)
  )
  const currentOpt = ACTION_OPTIONS.find((o) => o.id === action.id)

  // State for action type selection
  const selectedActionId = useObservable<string>(action.id)

  // State for forwarding URL
  const fwdStatusCode = useObservable<string>(
    action.id === "forwarding_url" ? String(action.value?.status_code || 301) : "301"
  )
  const fwdUrl = useObservable<string>(
    action.id === "forwarding_url" ? (action.value?.url || "") : ""
  )

  // State for simple value
  const simpleValue = useObservable<string>(
    action.value !== undefined && action.value !== null && typeof action.value !== "object"
      ? String(action.value)
      : ""
  )

  function handleTypeChange(newId: string) {
    if (newId === selectedActionId.value) return
    selectedActionId.setValue(newId)
    const newOpt = ACTION_OPTIONS.find((o) => o.id === newId)
    const newAction: PageRuleAction = { id: newId }
    if (newOpt?.hasValue) {
      const defVal = getDefaultValue(newId, newOpt.valueType)
      newAction.value = defVal
      if (newId === "forwarding_url") {
        fwdStatusCode.setValue(String(defVal?.status_code || 301))
        fwdUrl.setValue(defVal?.url || "")
      } else if (typeof defVal !== "object") {
        simpleValue.setValue(String(defVal))
      }
    }
    onUpdate(newAction)
  }

  return (
    <VStack alignment={"leading"} spacing={6} padding={{ vertical: 4 }}>
      <HStack>
        <Picker
          title={"动作"}
          value={selectedActionId.value}
          onChanged={(val: string) => handleTypeChange(val)}
        >
          {availableOptions.map((o: ActionOption) => (
            <Text key={o.id} tag={o.id}>
              {o.label}
            </Text>
          ))}
        </Picker>
        <Button action={onRemove} buttonStyle={"plain"}>
          <Image systemName={"minus.circle.fill"} foregroundStyle={"red"} />
        </Button>
      </HStack>

      {currentOpt?.id === "forwarding_url" && (
        <VStack spacing={6}>
          <Picker
            title={"状态码"}
            value={fwdStatusCode.value}
            onChanged={(val: string) => {
              fwdStatusCode.setValue(val)
              onUpdate({
                id: selectedActionId.value,
                value: { status_code: parseInt(val), url: fwdUrl.value },
              })
            }}
          >
            <Text tag={"301"}>301 - 永久重定向</Text>
            <Text tag={"302"}>302 - 临时重定向</Text>
          </Picker>
          <TextField
            title={"目标 URL"}
            value={fwdUrl.value}
            onChanged={(val: string) => {
              fwdUrl.setValue(val)
              onUpdate({
                id: selectedActionId.value,
                value: { status_code: parseInt(fwdStatusCode.value), url: val },
              })
            }}
            prompt={"https://example.com/$1"}
          />
        </VStack>
      )}

      {currentOpt?.valueType === "ssl" && (
        <Picker
          title={"SSL 模式"}
          value={simpleValue.value}
          onChanged={(val: string) => {
            simpleValue.setValue(val)
            onUpdate({ id: selectedActionId.value, value: val })
          }}
        >
          {SSL_OPTIONS.map((o: string) => (
            <Text key={o} tag={o}>{SSL_LABELS[o]}</Text>
          ))}
        </Picker>
      )}

      {currentOpt?.valueType === "cache_level" && (
        <Picker
          title={"缓存级别"}
          value={simpleValue.value}
          onChanged={(val: string) => {
            simpleValue.setValue(val)
            onUpdate({ id: selectedActionId.value, value: val })
          }}
        >
          {CACHE_LEVEL_OPTIONS.map((o: string) => (
            <Text key={o} tag={o}>{CACHE_LEVEL_LABELS[o]}</Text>
          ))}
        </Picker>
      )}

      {currentOpt?.valueType === "security_level" && (
        <Picker
          title={"安全级别"}
          value={simpleValue.value}
          onChanged={(val: string) => {
            simpleValue.setValue(val)
            onUpdate({ id: selectedActionId.value, value: val })
          }}
        >
          {SECURITY_LEVEL_OPTIONS.map((o: string) => (
            <Text key={o} tag={o}>{SECURITY_LEVEL_LABELS[o]}</Text>
          ))}
        </Picker>
      )}

      {currentOpt?.valueType === "on_off" && (
        <Picker
          title={"状态"}
          value={simpleValue.value}
          onChanged={(val: string) => {
            simpleValue.setValue(val)
            onUpdate({ id: selectedActionId.value, value: val })
          }}
        >
          <Text tag={"on"}>开启</Text>
          <Text tag={"off"}>关闭</Text>
        </Picker>
      )}

      {currentOpt?.valueType === "number" && (
        <TextField
          title={"值（秒）"}
          value={simpleValue.value}
          onChanged={(val: string) => {
            simpleValue.setValue(val)
            const num = parseInt(val)
            if (!isNaN(num)) {
              onUpdate({ id: selectedActionId.value, value: num })
            }
          }}
          prompt={"例如: 3600"}
        />
      )}
    </VStack>
  )
}