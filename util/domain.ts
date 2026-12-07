import { ZoneInfo } from "./api"

/**
 * 自定义域名绑定用到的纯逻辑：主机名清洗、格式校验、以及把主机名归到哪个 zone。
 * 单独放一层是为了能离线跑回归测试——绑错 zone 会直接把域名挂到别的站点上，
 * 这种错误在真机上很难查，值得锁住行为。
 */

/**
 * 把用户可能粘进来的各种形态收敛成裸主机名：
 * 去协议、去路径、去端口、去尾点，统一小写。
 */
export function normalizeHostname(input: string): string {
  let value = (input || "").trim().toLowerCase()
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
  value = value.split("/")[0]
  value = value.split("?")[0]
  value = value.split("#")[0]
  // IPv6 不在自定义域名的范畴内，这里的冒号一律当端口处理
  value = value.split(":")[0]
  value = value.replace(/\.+$/, "")
  return value
}

/** 返回错误说明；合法时返回 null。 */
export function validateHostname(hostname: string): string | null {
  if (!hostname) return "请输入要绑定的域名"
  if (hostname.length > 253) return "域名过长"
  if (hostname.startsWith("*.") || hostname.includes("*")) {
    return "自定义域名不支持通配符，通配符请改用 Worker Routes"
  }
  if (!hostname.includes(".")) return "请输入完整域名，例如 api.example.com"
  const labels = hostname.split(".")
  for (const label of labels) {
    if (!label) return "域名中不能有连续的点"
    if (label.length > 63) return "域名中单段长度不能超过 63 个字符"
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label)) {
      return "域名只能包含字母、数字和连字符，且每段不能以连字符开头或结尾"
    }
  }
  return null
}

/**
 * 找出主机名属于哪个 zone。
 *
 * 取**最长**后缀匹配：账号里同时有 `example.com` 和 `dev.example.com` 时，
 * `a.dev.example.com` 必须归到 `dev.example.com`，否则绑定会落到错误的站点上。
 * 只认完整的标签边界，`notexample.com` 不算 `example.com` 的子域。
 */
export function matchZoneForHostname(hostname: string, zones: ZoneInfo[]): ZoneInfo | null {
  let matched: ZoneInfo | null = null

  for (const zone of zones) {
    const zoneName = (zone.name || "").toLowerCase()
    if (!zoneName) continue
    if (hostname !== zoneName && !hostname.endsWith(`.${zoneName}`)) continue
    if (!matched || zoneName.length > matched.name.length) {
      matched = zone
    }
  }

  return matched
}
