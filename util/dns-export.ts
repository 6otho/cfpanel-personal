import { DnsRecord } from "./api";

export function recordsToCsv(records: DnsRecord[], zoneName: string): string {
  const lines: string[] = [];
  lines.push("Type,Name,Content,TTL,Proxied,Priority");
  for (const r of records) {
    const name = csvEscape(r.name);
    const content = csvEscape(r.content);
    const priority = r.priority !== undefined ? String(r.priority) : "";
    lines.push(`${r.type},${name},${content},${r.ttl},${r.proxied},${priority}`);
  }
  return lines.join("\n");
}

export function recordsToBindFormat(records: DnsRecord[], zoneName: string): string {
  const lines: string[] = [];
  lines.push(`; Zone file for ${zoneName}`);
  lines.push(`; Exported at ${new Date().toISOString()}`);
  lines.push(`$ORIGIN ${zoneName}.`);
  lines.push(`$TTL 3600`);
  lines.push("");

  for (const r of records) {
    let name = r.name;
    if (name === zoneName) {
      name = "@";
    } else if (name.endsWith("." + zoneName)) {
      name = name.slice(0, -(zoneName.length + 1));
    }

    const ttl = r.ttl === 1 ? "" : String(r.ttl);
    let content = r.content;

    switch (r.type) {
      case "MX":
        content = `${r.priority || 10} ${r.content}.`;
        break;
      case "CNAME":
      case "NS":
        content = `${r.content}.`;
        break;
      case "TXT":
        content = `"${r.content}"`;
        break;
      case "SRV":
        content = `${r.priority || 0} ${r.content}`;
        break;
      case "CAA":
        content = r.content;
        break;
    }

    const parts = [name, ttl, "IN", r.type, content].filter(Boolean);
    lines.push(parts.join("\t"));
  }

  return lines.join("\n");
}

function csvEscape(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
