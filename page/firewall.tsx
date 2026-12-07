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
import { api, FirewallRule, FirewallRuleInput } from "../util/api"
import { yellow } from "../util/const"

const ACTIONS = [
  { value: "block", label: "阻止" },
  { value: "challenge", label: "质询" },
  { value: "js_challenge", label: "JS 质询" },
  { value: "managed_challenge", label: "托管质询" },
  { value: "allow", label: "允许" },
  { value: "log", label: "记录" },
  { value: "bypass", label: "绕过" },
]

function getActionLabel(action: string): string {
  return ACTIONS.find((a) => a.value === action)?.label || action
}

const EXPRESSION_FIELDS = [
  { value: "ip.src", label: "IP 地址 (ip.src)" },
  { value: "http.host", label: "主机名 (http.host)" },
  { value: "http.request.uri.path", label: "URI 路径 (http.request.uri.path)" },
  { value: "http.request.method", label: "请求方法 (http.request.method)" },
  { value: "ip.geoip.country", label: "国家 (ip.geoip.country)" },
]

const EXPRESSION_OPERATORS = [
  { value: "eq", label: "等于 (eq)" },
  { value: "ne", label: "不等于 (ne)" },
  { value: "contains", label: "包含 (contains)" },
  { value: "matches", label: "匹配 (matches)" },
  { value: "in", label: "属于 (in)" },
]

export function View({ zoneId, zoneName }: { zoneId: string; zoneName: string }) {
  const dismiss = Navigation.useDismiss()
  const rules = useObservable<FirewallRule[]>([])
  const loading = useObservable<boolean>(true)
  const error = useObservable<string | null>(null)

  async function fetchRules(): Promise<void> {
    try {
      loading.setValue(true)
      error.setValue(null)
      const result = await api.getFirewallRules(zoneId)
      rules.setValue(result)
    } catch (e: unknown) {
      error.setValue(e instanceof Error ? e.message : "获取防火墙规则失败")
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    fetchRules()
  }, [])

  const toolbar = {
    topBarLeading: [
      <Button title={"返回"} systemImage={"chevron.left"} action={dismiss} />,
    ],
    topBarTrailing: [
      <Button
        title={"添加"}
        systemImage={"plus"}
        action={() =>
          Navigation.present(
            <FirewallRuleEditor zoneId={zoneId} onSave={fetchRules} />
          )
        }
      />,
    ],
  }

  return (
    <NavigationStack>
      <List navigationTitle={"防火墙规则"} toolbar={toolbar} refreshable={fetchRules}>
        <RuleListContent
          zoneId={zoneId}
          rules={rules}
          loading={loading}
          error={error}
          fetchRules={fetchRules}
        />
      </List>
    </NavigationStack>
  )
}

interface RuleListContentProps {
  zoneId: string
  rules: { value: FirewallRule[] }
  loading: { value: boolean }
  error: { value: string | null }
  fetchRules: () => Promise<void>
}

function RuleListContent({
  zoneId,
  rules,
  loading,
  error,
  fetchRules,
}: RuleListContentProps) {
  if (loading.value) {
    return (
      <Section>
        <HStack padding={{ vertical: 16 }} frame={{ maxWidth: "infinity" }}>
          <Spacer />
          <ProgressView />
          <Spacer />
        </HStack>
      </Section>
    )
  }

  if (error.value) {
    return (
      <Section>
        <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity" }}>
          <Text foregroundStyle={"red"}>{error.value}</Text>
          <Button title={"重试"} action={fetchRules} />
        </VStack>
      </Section>
    )
  }

  if (rules.value.length === 0) {
    return (
      <Section>
        <VStack
          padding={20}
          spacing={10}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        >
          <Image systemName={"flame"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
          <Text foregroundStyle={"secondaryLabel"}>暂无防火墙规则</Text>
        </VStack>
      </Section>
    )
  }

  return (
    <Section>
      {rules.value.map((rule: FirewallRule) => (
        <FirewallRuleRow key={rule.id} rule={rule} zoneId={zoneId} onRefresh={fetchRules} />
      ))}
    </Section>
  )
}

function FirewallRuleRow({
  rule,
  zoneId,
  onRefresh,
}: {
  rule: FirewallRule
  zoneId: string
  onRefresh: () => Promise<void>
}) {
  async function handleAction(): Promise<void> {
    const actionIndex = await Dialog.actionSheet({
      title: rule.description || "防火墙规则",
      message: rule.filter.expression,
      actions: [
        { label: "编辑" },
        { label: rule.paused ? "启用" : "禁用" },
        { label: "删除", destructive: true },
      ],
    })

    if (actionIndex === 0) {
      await Navigation.present(
        <FirewallRuleEditor zoneId={zoneId} existingRule={rule} onSave={onRefresh} />
      )
    } else if (actionIndex === 1) {
      try {
        await api.updateFirewallRule(zoneId, rule.id, {
          id: rule.id,
          description: rule.description,
          action: rule.action,
          filter: {
            id: rule.filter.id,
            expression: rule.filter.expression,
            paused: !rule.paused,
          },
          paused: !rule.paused,
        })
        await onRefresh()
      } catch (e: unknown) {
        Dialog.alert({
          message: e instanceof Error ? e.message : "操作失败",
        })
      }
    } else if (actionIndex === 2) {
      const confirmed = await Dialog.confirm({
        title: "确认删除",
        message: `确定要删除防火墙规则 "${rule.description || "未命名"}" 吗？`,
        cancelLabel: "取消",
        confirmLabel: "删除",
      })
      if (confirmed) {
        try {
          await api.deleteFirewallRule(zoneId, rule.id)
          await onRefresh()
        } catch (e: unknown) {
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
          <Text font={"subheadline"} bold lineLimit={1}>
            {rule.description || "未命名规则"}
          </Text>
          <Spacer />
          <Text
            font={"caption2"}
            foregroundStyle={"white"}
            bold
            padding={{ horizontal: 6, vertical: 2 }}
            background={rule.paused ? "gray" : yellow}
            clipShape={"capsule"}
          >
            {rule.paused ? "已暂停" : getActionLabel(rule.action)}
          </Text>
        </HStack>
        <Text font={"caption"} foregroundStyle={"secondaryLabel"} lineLimit={2}>
          {rule.filter.expression}
        </Text>
      </VStack>
    </Button>
  )
}

interface FirewallRuleEditorProps {
  zoneId: string
  existingRule?: FirewallRule
  onSave?: () => Promise<void>
}

function FirewallRuleEditor({ zoneId, existingRule, onSave }: FirewallRuleEditorProps) {
  const dismiss = Navigation.useDismiss()
  const isEdit = !!existingRule

  const description = useObservable<string>(existingRule?.description || "")
  const action = useObservable<string>(existingRule?.action || "block")
  const expression = useObservable<string>(existingRule?.filter?.expression || "")
  const saving = useObservable<boolean>(false)

  const builderField = useObservable<string>("ip.src")
  const builderOp = useObservable<string>("eq")
  const builderValue = useObservable<string>("")

  function insertExpression(): void {
    if (!builderValue.value.trim()) {
      Dialog.alert({ message: "请输入值" })
      return
    }
    const snippet = `(${builderField.value} ${builderOp.value} "${builderValue.value.trim()}")`
    const current = expression.value.trim()
    if (current) {
      expression.setValue(current + " and " + snippet)
    } else {
      expression.setValue(snippet)
    }
    builderValue.setValue("")
  }

  async function handleSave(): Promise<void> {
    if (!expression.value.trim()) {
      Dialog.alert({ message: "请输入表达式" })
      return
    }

    try {
      saving.setValue(true)
      if (isEdit && existingRule) {
        await api.updateFirewallRule(zoneId, existingRule.id, {
          id: existingRule.id,
          description: description.value,
          action: action.value,
          filter: {
            id: existingRule.filter.id,
            expression: expression.value,
          },
        })
      } else {
        const payload: FirewallRuleInput[] = [
          {
            description: description.value,
            action: action.value,
            filter: { expression: expression.value },
          },
        ]
        await api.createFirewallRule(zoneId, payload)
      }
      if (onSave) await onSave()
      dismiss()
    } catch (e: unknown) {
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
        navigationTitle={isEdit ? "编辑防火墙规则" : "添加防火墙规则"}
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
        <Section title={"规则信息"}>
          <TextField title={"描述"} value={description} prompt={"例如: 止恶意 IP"} />
          <Picker title={"动作"} value={action}>
            {ACTIONS.map((a) => (
              <Text key={a.value} tag={a.value}>
                {a.label}
              </Text>
            ))}
          </Picker>
        </Section>

        <Section title={"表达式"}>
          <TextField
            title={"表达式"}
            value={expression}
            prompt={'例如: (ip.src eq "1.2.3.4")'}
            axis={"vertical"}
          />
        </Section>

        <Section title={"表达构建器"}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            选择字段和运算符后点击"插入"，将自动拼接到表达式中。
          </Text>
          <Picker title={"字段"} value={builderField}>
            {EXPRESSION_FIELDS.map((f) => (
              <Text key={f.value} tag={f.value}>
                {f.label}
              </Text>
            ))}
          </Picker>
          <Picker title={"运算符"} value={builderOp}>
            {EXPRESSION_OPERATORS.map((o) => (
              <Text key={o.value} tag={o.value}>
                {o.label}
              </Text>
            ))}
          </Picker>
          <TextField title={"值"} value={builderValue} prompt={"例如: 1.2.3.4"} />
          <Button action={insertExpression} buttonStyle={"plain"}>
            <HStack padding={{ vertical: 4 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
              <Image systemName={"plus.circle.fill"} foregroundStyle={yellow} />
              <Text foregroundStyle={yellow}>插入到表达式</Text>
            </HStack>
          </Button>
        </Section>
      </List>
    </NavigationStack>
  )
}
