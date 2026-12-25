// ---------- review topics: what patients mention most (keyword counting over the texts) ----------
export const TOPICS: { id: string; title: string; re: string }[] = [
  { id: 'attentive', title: 'Внимательный врач', re: 'внимательн|выслушал|вдумчив|подробн' },
  { id: 'explain', title: 'Всё объяснили', re: 'объясни|объясня|рассказ|простыми словами|понятн' },
  { id: 'painless', title: 'Без боли', re: 'без боли|не почувствова|анестези|не беспокоит' },
  { id: 'noqueue', title: 'Без очереди', re: 'без очеред|вовремя|в назначенное время|не надо долго ждать|удобное время' },
  { id: 'kids', title: 'Подход к детям', re: 'ребён|ребен|сын|дочк|подрост|прививк|игров' },
  { id: 'fast', title: 'Быстрые результаты', re: 'в тот же день|на следующий день|результаты пришли|прислали' },
];
export function topicCounts(texts: string[]) {
  return TOPICS.map((t) => { const re = new RegExp(t.re, 'i'); return { ...t, count: texts.filter((x) => re.test(x)).length }; })
    .filter((t) => t.count > 0).sort((a, b) => b.count - a.count);
}
