import common from "./common.json";
import form from "./form.json";
import sessions from "./sessions.json";
import settings from "./settings.json";
import samples from "./samples.json";

export const japanesePreview = process.env.NEXT_PUBLIC_OPTIO_JA_PREVIEW === "1";
const labels = new Map(Object.entries({ ...settings, ...sessions, ...form, ...common }));
const localFirst = process.env.NEXT_PUBLIC_OPTIO_LOCAL_FIRST === "1";
const examples = new Map(localFirst ? [] : Object.entries(samples));
if (localFirst) labels.set("Local Dev", "ローカル環境");
function normalized(s: string) {
  return s.trim().replace(/\s+/g, " ");
}

export function sampleText(s: string) {
  return examples.get(normalized(s));
}

const units: Record<string, string> = { s: "秒", m: "分", h: "時間", d: "日", w: "週間" };
function translated(key: string): string | undefined {
  const known = labels.get(key) ?? examples.get(key);
  if (known) return known;
  const time = /^(\d+)([smhdw])(?: (\d+)([smh]))?( ago)?$/.exec(key);
  if (time)
    return (
      time[1] + units[time[2]] + (time[3] ? time[3] + units[time[4]] : "") + (time[5] ? "前" : "")
    );
  if (/^\d+ live$/.test(key)) return key.split(" ")[0] + "件実行中";
  if (/^\d+ items?$/.test(key)) return key.split(" ")[0] + "件";
  const edit = /^Edit (Example · .+)$/.exec(key);
  if (edit) return "「" + (examples.get(edit[1]) ?? edit[1]) + "」を編集";
  const hook = /^Started by a webhook at (\/api\/hooks\/[^,]+),$/.exec(key);
  if (hook) return hook[1] + " へのWebhookで開始。";
  const action = /^(Started by |Starts on: |Optio Agent — )(.+)$/.exec(key);
  if (action)
    return (
      (action[1].startsWith("Optio") ? "Optioアシスタント — " : "開始条件　") +
      (labels.get(action[2]) ?? action[2])
    );
  const tag = /^(.+) · (schedule|manual|webhook|GitHub ticket|Linear ticket|optio)$/.exec(key);
  if (tag) return (labels.get(tag[1]) ?? tag[1]) + " · " + (labels.get(tag[2]) ?? tag[2]);
  const blank = /^Leave blank to call it “(.+)”\.$/.exec(key);
  if (blank) return "空欄の場合は「" + blank[1] + "」を使用します。";
  const exit = /^Completed — exit code (\d+)$/.exec(key);
  if (exit) return "完了（終了コード " + exit[1] + "）";
  return undefined;
}

export function localize(text: string, sampleOnly = false): string {
  const key = normalized(text);
  if (!key) return text;
  const result = sampleOnly ? examples.get(key) : translated(key);
  return result && result !== key ? text.replace(text.trim(), () => result) : text;
}
