export function formatNumber(number: number, precision: number = 10) {
  if (number < precision) return number.toString();

  const superscripts = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];

  const power = Math.floor(Math.log10(number));
  const exponentStr = power
    .toString()
    .split("")
    .map((d) => superscripts[parseInt(d)])
    .join("");

  return `10${exponentStr}`;
}

export function formatCount(n: number): string {
  if (n < 1000) return n.toString()
  if (n < 1000000) {
    const v = n / 1000
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(1)).replace(/\.0$/, "") + "K"
  }
  const v = n / 1000000
  return (v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.0+$/, "") + "M"
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const index = Math.min(i, units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return value.toFixed(index === 0 ? 0 : 2) + " " + units[index];
}
