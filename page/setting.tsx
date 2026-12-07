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
  useObservable,
} from "scripting";
import { api, AccountInfo, CloudflareAccountOption } from "../util/api";
import { yellow } from "../util/const";

export function View() {
  const dismiss = Navigation.useDismiss();
  const accounts = useObservable<AccountInfo[]>(api.getAccountsList());
  const activeId = useObservable<string>(api.getActiveAccountId());

  async function refresh() {
    accounts.setValue([...api.getAccountsList()]);
    activeId.setValue(api.getActiveAccountId());
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={"账号管理"}
        toolbar={{
          topBarLeading: [
            <Button title={"关闭"} systemImage={"xmark"} action={dismiss} />,
          ],
          topBarTrailing: [
            <Button
              title={"添加"}
              systemImage={"plus"}
              action={() =>
                Navigation.present(<AccountEditor onSave={refresh} />)
              }
            />,
          ],
        }}
        refreshable={refresh}
      >
        {accounts.value.length === 0 ? (
          <Section>
            <VStack padding={20} spacing={10} frame={{ maxWidth: "infinity" }}>
              <Image systemName={"person.crop.circle.badge.plus"} font={"largeTitle"} foregroundStyle={"secondaryLabel"} />
              <Text foregroundStyle={"secondaryLabel"}>暂无账号，点击右上角添加</Text>
            </VStack>
          </Section>
        ) : (
          <Section header={<Text>账号列表</Text>} footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>点击切换账号，左滑删除，右滑编辑</Text>}>
            {accounts.value.map((account: AccountInfo) => (
              <HStack
                key={account.id}
                padding={{ vertical: 8 }}
                frame={{ maxWidth: "infinity" }}
                contentShape={"rect"}
                onTapGesture={() => {
                  api.switchToAccount(account.id);
                  refresh();
                }}
                leadingSwipeActions={{
                  allowsFullSwipe: false,
                  actions: [
                    <Button
                      title={"编辑"}
                      systemImage={"pencil"}
                      tint={"blue"}
                      action={() =>
                        Navigation.present(
                          <AccountEditor existingAccount={account} onSave={refresh} />
                        )
                      }
                    />,
                  ],
                }}
                trailingSwipeActions={{
                  allowsFullSwipe: false,
                  actions: [
                    <Button
                      title={"删除"}
                      role={"destructive"}
                      systemImage={"trash"}
                      tint={"red"}
                      action={() => {
                        api.removeAccount(account.id);
                        refresh();
                      }}
                    />,
                  ],
                }}
              >
                <VStack alignment={"leading"} spacing={2}>
                  <Text font={"subheadline"} bold>{account.label}</Text>
                  <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
                    {account.email || "仅 Token 认证"}
                  </Text>
                  <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
                    Cloudflare 账户: {account.accountName || "未命名账户"} ({account.accountId || "未选择"})
                  </Text>
                </VStack>
                <Spacer />
                {account.id === activeId.value && (
                  <Image systemName={"checkmark.circle.fill"} foregroundStyle={yellow} />
                )}
              </HStack>
            ))}
          </Section>
        )}
      </List>
    </NavigationStack>
  );
}

// ---- Account Editor ----

interface AccountEditorProps {
  existingAccount?: AccountInfo;
  onSave?: () => void;
}

function AccountEditor({ existingAccount, onSave }: AccountEditorProps) {
  const dismiss = Navigation.useDismiss();
  const isEdit = !!existingAccount;

  const label = useObservable<string>(existingAccount?.label || "");
  const email = useObservable<string>(existingAccount?.email || "");
  const token = useObservable<string>(existingAccount?.token || "");
  const selectedAccountId = useObservable<string>(existingAccount?.accountId || "");
  const accountOptions = useObservable<CloudflareAccountOption[]>(
    existingAccount?.accountId
      ? [{ id: existingAccount.accountId, name: existingAccount.accountName || existingAccount.accountId }]
      : []
  );
  const saving = useObservable<boolean>(false);

  async function handleSave() {
      if (!token.value.trim()) {
        Dialog.alert({ message: "请输入 Token" })
        return
      }

      saving.setValue(true)

      const nextLabel = label.value.trim() || email.value.trim() || "账号"
      const res = isEdit && existingAccount
        ? await api.updateAccount(existingAccount.id, nextLabel, email.value, token.value, selectedAccountId.value)
        : await api.saveNewAccount(nextLabel, email.value, token.value, selectedAccountId.value)

      saving.setValue(false)

      if (res.accounts) {
        accountOptions.setValue(res.accounts)
        if (!selectedAccountId.value && res.accounts.length === 1) {
          selectedAccountId.setValue(res.accounts[0].id)
        }
      }

      if (!res.success) {
        Dialog.alert({
          title: res.requiresAccountSelection ? "请选择账户" : "验证失败",
          message: res.error || "未知错误",
        })
      } else {
        if (onSave) onSave()
        dismiss()
      }
    }

  async function handleLoadAccounts() {
    if (!token.value.trim()) {
      Dialog.alert({ message: "请先输入 Token" })
      return
    }

    saving.setValue(true)
    const result = await api.listCloudflareAccounts(email.value, token.value)
    saving.setValue(false)

    if (!result.success) {
      Dialog.alert({
        title: "读取失败",
        message: result.error || "未知错误",
      })
      return
    }

    accountOptions.setValue(result.accounts)

    const readableAccounts = result.accounts.filter((account: CloudflareAccountOption) => account.pagesReadable)

    if (!selectedAccountId.value) {
      if (readableAccounts.length === 1) {
        selectedAccountId.setValue(readableAccounts[0].id)
      } else if (result.accounts.length === 1) {
        selectedAccountId.setValue(result.accounts[0].id)
      }
    }

    if (readableAccounts.length === 0) {
      await Dialog.alert({
        title: "未找到可访问的 Pages 账户",
        message: result.accounts
          .map((account: CloudflareAccountOption) =>
            `${account.name} (${account.id})\n${account.pagesError || "无法读取 Pages 列表"}`
          )
          .join("\n\n"),
      })
      return
    }

    if (!selectedAccountId.value && readableAccounts.length > 1) {
      await Dialog.alert({
        title: "请选择账户",
        message: "检测到多个可访问 Pages 的 Cloudflare 账户，请选择 Pages 项目所在的账户。",
      })
    } else if (readableAccounts.length === 1) {
      await Dialog.alert({
        title: "已自动选择账户",
        message: `${readableAccounts[0].name} (${readableAccounts[0].id}) 可访问 Pages${typeof readableAccounts[0].pagesProjectCount === "number" ? `，项目数：${readableAccounts[0].pagesProjectCount}` : ""}。`,
      })
    } else if (result.accounts.length > 1) {
      await Dialog.alert({
        title: "请选择账户",
        message: "检测到多个 Cloudflare 账户，请优先选择标记为 Pages 可访问的账户。",
      })
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={isEdit ? "编辑账号" : "添加账号"}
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
        <Section title={"账号信息"}>
          <TextField title={"标签名称"} value={label} prompt={"例如: 工作账号"} />
          <TextField title={"邮箱"} value={email} prompt={"可选，用于 API Key 认证"} />
          <TextField title={"Token"} value={token} prompt={"API Token 或 Global API Key"} />
        </Section>
        <Section title={"Cloudflare 账户"}>
          <Picker
            title={"账户"}
            value={selectedAccountId.value}
            onChanged={(value: string) => selectedAccountId.setValue(value)}
            pickerStyle={"menu"}
          >
            <Text tag={""}>请先读取账户</Text>
            {accountOptions.value.map((account: CloudflareAccountOption) => (
              <Text key={account.id} tag={account.id}>
                {account.name} ({account.id}){account.pagesReadable ? ` [Pages可读${typeof account.pagesProjectCount === "number" ? `:${account.pagesProjectCount}` : ""}]` : account.pagesError ? " [Pages失败]" : ""}
              </Text>
            ))}
          </Picker>
          <Button title={saving.value ? "读取中..." : "读取 Cloudflare 账户"} action={handleLoadAccounts} />
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>
            多账户场景下，必须选择 Pages 项目实际所在的 Cloudflare 账户。
          </Text>
          {selectedAccountId.value ? (
            <Text font={"caption2"} foregroundStyle={"tertiaryLabel"}>
              当前选择: {accountOptions.value.find((account: CloudflareAccountOption) => account.id === selectedAccountId.value)?.name || selectedAccountId.value}
            </Text>
          ) : null}
        </Section>
        <Section footer={<Text font={"caption"} foregroundStyle={"secondaryLabel"}>Token 会安全存储在 Keychain 中。如果仅使用 API Token，邮箱可留空。</Text>}>
        </Section>
      </List>
    </NavigationStack>
  );
}
