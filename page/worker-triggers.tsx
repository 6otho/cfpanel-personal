import { Button, HStack, Image, Spacer, List, Navigation, NavigationStack, ProgressView, Section, Text, TextField, useEffect, useObservable } from "scripting"
import { api } from "../util/api"

import { yellow } from "../util/const"

export function ProjectAction({ title, systemImage, action, navigation, destructive }: {
  title: string; systemImage?: string; action: () => unknown; navigation?: boolean; destructive?: boolean;
}) {
  return <Button buttonStyle={"plain"} action={async () => { await action() }}>
    <HStack padding={{ vertical: 6 }} frame={{ maxWidth: "infinity" }} contentShape={"rect"}>
      {systemImage ? <Image systemName={systemImage} foregroundStyle={yellow} /> : null}
      <Text foregroundStyle={destructive ? "red" : "label"}>{title}</Text>
      <Spacer />
      {navigation ? <Image systemName={"chevron.right"} foregroundStyle={"tertiaryLabel"} /> : null}
    </HStack>
  </Button>
}

export function EditValue({ title, hint, initial, onSave }: { title: string; hint: string; initial: string; onSave: (value: string) => Promise<void> }) {
  const dismiss = Navigation.useDismiss()
  const value = useObservable(initial)
  const busy = useObservable(false)
  const error = useObservable("")
  return <NavigationStack><List navigationTitle={title}>
    <Section footer={<Text>{hint}</Text>}><TextField title={"规则"} value={value} /></Section>
    {error.value ? <Text foregroundStyle={"red"}>{error.value}</Text> : null}
    <ProjectAction title={busy.value ? "保存中…" : "保存"} action={async () => {
      if (busy.value) return
      const next = value.value.trim()
      if (!next) { error.setValue("请输入规则"); return }
      busy.setValue(true)
      try { await onSave(next); dismiss() }
      catch (e) { error.setValue(e instanceof Error ? e.message : String(e)) }
      finally { busy.setValue(false) }
    }} />
    <ProjectAction title={"取消"} action={() => { if (!busy.value) dismiss() }} />
  </List></NavigationStack>
}

export function WorkerTriggers({ name }: { name: string }) {
  const dismiss = Navigation.useDismiss()
  const items = useObservable<string[]>([])
  const error = useObservable("")
  const busy = useObservable(true)
  const ready = useObservable(false)
  async function read() { return (await api.getWorkerSchedules(name)).map(item => item.cron!) }
  async function load() {
    busy.setValue(true)
    error.setValue("")
    ready.setValue(false)
    try { items.setValue(await read()); ready.setValue(true) }
    catch (e) { error.setValue(e instanceof Error ? e.message : String(e)) }
    finally { busy.setValue(false) }
  }
  useEffect(() => { void load() }, [])
  async function write(before: string[], after: string[]) {
    if (busy.value || !ready.value) throw new Error("请先刷新触发器列表")
    busy.setValue(true)
    try {
      const current = await read()
      if (JSON.stringify([...before].sort()) !== JSON.stringify([...current].sort())) {
        items.setValue(current)
        throw new Error("云端列表已变化，已刷新，请重新操作")
      }
      await api.updateWorkerSchedules(name, after.map(cron => ({ cron })))
      items.setValue(after)
    } finally { busy.setValue(false) }
  }
  function edit(index: number) {
    const before = [...items.value]
    return Navigation.present(<EditValue title={index < 0 ? "新增 Cron" : "编辑 Cron"} hint="UTC，五段表达式，例如 */15 * * * *。Worker 必须实现 scheduled()。" initial={before[index] || ""} onSave={async raw => {
      const cron = raw.replace(/\s+/g, " ").toUpperCase()
      if (cron.split(" ").length !== 5) throw new Error("请输入五段 Cron 表达式")
      if (before.some((item, i) => i !== index && item === cron)) throw new Error("相同表达式已存在")
      const after = [...before]
      if (index < 0) after.push(cron); else after[index] = cron
      await write(before, after)
    }} />)
  }
  return <NavigationStack><List navigationTitle={"Cron 定时触发器"}>
    <ProjectAction title={"返回"} action={dismiss} />
    {busy.value ? <ProgressView /> : null}
    {error.value ? <Text foregroundStyle={"red"}>{error.value}</Text> : null}
    {!busy.value ? <ProjectAction title={"刷新"} action={load} /> : null}
    {ready.value && !busy.value ? <Section title={"定时规则（UTC）"}>
      <ProjectAction title={"新增触发器"} systemImage={"plus"} action={() => edit(-1)} />
      {items.value.map((cron, i) => <Section key={`${i}:${cron}`} title={cron}>
        <ProjectAction title={"编辑"} action={() => edit(i)} />
        <ProjectAction title={"删除"} destructive action={async () => {
          const before = [...items.value]
          if (!await Dialog.confirm({ title: "删除定时触发器？", message: cron, confirmLabel: "删除" })) return
          try { await write(before, before.filter((_, index) => index !== i)) }
          catch (e) { await Dialog.alert({ message: e instanceof Error ? e.message : String(e) }) }
        }} />
      </Section>)}
    </Section> : null}
  </List></NavigationStack>
}

export function WorkerDeployments({ name }: { name: string }) {
  const dismiss = Navigation.useDismiss()
  const data = useObservable<Awaited<ReturnType<typeof api.getWorkerDeployments>>>([])
  const busy = useObservable(true)
  const error = useObservable("")
  async function load() {
    busy.setValue(true)
    error.setValue("")
    try { data.setValue(await api.getWorkerDeployments(name)) }
    catch (e) { error.setValue(e instanceof Error ? e.message : String(e)) }
    finally { busy.setValue(false) }
  }
  useEffect(() => { void load() }, [])
  return <NavigationStack><List navigationTitle={"Worker 部署信息"} refreshable={load}>
    <ProjectAction title={"返回"} action={dismiss} />
    {busy.value ? <ProgressView /> : null}
    {error.value ? <Section><Text foregroundStyle={"red"}>{error.value}</Text><ProjectAction title={"重试"} action={load} /></Section> : null}
    {!busy.value && !error.value && !data.value.length ? <Text>暂无部署记录</Text> : null}
    {data.value.map((deployment, index) => <Section key={deployment.id || String(index)} title={index === 0 ? "最新部署" : "历史部署"}>
      {deployment.createdOn ? <Text>时间：{deployment.createdOn}</Text> : null}
      {deployment.id ? <Text>部署 ID：{deployment.id}</Text> : null}
      {deployment.source ? <Text>来源：{deployment.source}</Text> : null}
      {deployment.strategy ? <Text>策略：{deployment.strategy}</Text> : null}
      {deployment.versions.map((version, i) => <Text key={`${i}:${version.id}`}>{`版本：${version.id}${version.percentage === null ? "" : ` · 流量 ${version.percentage}%`}`}</Text>)}
    </Section>)}
  </List></NavigationStack>
}
