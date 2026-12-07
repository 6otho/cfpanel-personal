import { DnsRecordInput } from "./api";

export function parseCsv(csv: string): DnsRecordInput[] {
  const lines = csv.split("\n").map((l: string) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  // Skip header
  const records: DnsRecordInput[] = [];
  for (let i = 1; i < lines.length; i++) {
    const fields = parseCsvLine(lines[i]);
    if (fields.length < 4) continue;

    const type = fields[0].trim().toUpperCase();
    const name = fields[1].trim();
    const content = fields[2].trim();
    const ttl = parseInt(fields[3].trim()) || 1;
    const proxied = fields[4]?.trim().toLowerCase() === "true";
    const priority = fields[5]?.trim() ? parseInt(fields[5].trim()) : undefined;

    const record: DnsRecordInput = { type, name, content, ttl, proxied };
    if (priority !== undefined && !isNaN(priority)) {
      record.priority = priority;
    }
    records.push(record);
  }
  return records;
}

export function parseBindFormat(content: string, zoneName: string): DnsRecordInput[] {
  const lines = content.split("\n");
  const records: DnsRecordInput[] = [];
  let origin = zoneName + ".";
  let defaultTtl = 3600;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith(";")) continue;

    if (line.startsWith("$ORIGIN")) {
      origin = line.split(/\s+/)[1] || origin;
      continue;
    }
    if (line.startsWith("$TTL")) {
      defaultTtl = parseInt(line.split(/\s+/)[1]) || defaultTtl;
      continue;
    }

    const parts = line.split(/\s+/);
    if (parts.length < 4) continue;

    let idx = 0;
    let name = parts[idx++];

    // Resolve relative names
    if (name === "@") {
      name = zoneName;
    } else if (!name.endsWith(".")) {
      name = name + "." + zoneName;
    } else {
      name = name.slice(0, -1); // remove trailing dot
    }

    // Parse optional TTL
    let ttl = defaultTtl;
    if (/^\d+$/.test(parts[idx])) {
      ttl = parseInt(parts[idx++]);
    }

    // Skip class (IN)
    if (parts[idx]?.toUpperCase() === "IN") {
      idx++;
    }

    const type = parts[idx++]?.toUpperCase();
    if (!type) continue;

    let recordContent = parts.slice(idx).join(" ");
    let priority: number | undefined;

    switch (type) {
      case "MX": {
        const mxPri = parseInt(parts[idx]);
        if (!isNaN(mxPri)) {
          priority = mxPri;
          recordContent = parts.slice(idx + 1).join(" ");
        }
        recordContent = recordContent.replace(/\.$/, "");
        break;
      }
      case "CNAME":
      case "NS":
        recordContent = recordContent.replace(/\.$/, "");
        break;
      case "TXT":
        recordContent = recordContent.replace(/^"(.*)"$/, "$1");
        break;
      case "SRV": {
        const srvPri = parseInt(parts[idx]);
        if (!isNaN(srvPri)) {
          priority = srvPri;
          recordContent = parts.slice(idx + 1).join(" ");
        }
        break;
      }
    }

    const record: DnsRecordInput = {
      type,
      name,
      content: recordContent,
      ttl,
      proxied: false,
    };
    if (priority !== undefined) {
      record.priority = priority;
    }
    records.push(record);
  }

  return records;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        fields.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
  }
  fields.push(current);
  return fields;
}
