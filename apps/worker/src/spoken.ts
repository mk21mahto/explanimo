const money: Record<string, string> = { $: "dollars", "€": "euros", "£": "pounds" };
const bigNumbers = /^(thousand|million|billion|trillion)\b/i;

/**
 * Every written word with the words that are spoken for it. "$5 million" is shown as it is and spoken as "5 million dollars".
 * A lone dash is shown but not spoken.
 */
export function spokenWords(narration: string): { text: string; spoken: string[] }[] {
  const words = narration.split(/\s+/).filter(Boolean).map((text) => ({ text, spoken: /[\p{L}\p{N}]/u.test(text) ? [text] : [] as string[] }));
  for (const [i, word] of words.entries()) {
    const [, before, sign, amount, after] = /^([^\p{L}\p{N}$€£]*)([$€£])(\d[\d.,]*\d|\d)(.*)$/u.exec(word.text) ?? [];
    if (!sign || amount === undefined) continue;
    const next = words[i + 1];
    const name = amount === "1" && !bigNumbers.test(next?.text ?? "") ? money[sign]!.slice(0, -1) : money[sign]!;
    if (!after && next && bigNumbers.test(next.text)) {
      const [, size, rest] = /^(\p{L}+)(.*)$/u.exec(next.text)!;
      word.spoken = [`${before}${amount}`];
      next.spoken = [size!, `${name}${rest}`];
    } else if (!/^[\p{L}\p{N}]/u.test(after ?? "")) word.spoken = [`${before}${amount}`, `${name}${after}`];
  }
  return words;
}
