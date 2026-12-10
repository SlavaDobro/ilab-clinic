// Helpers for direction A. Data comes from src/lib (read only).
import { analyses, doctors, groups, groupDepartments, deptFromPrice, deptById, type Doctor } from '../../lib/data';
import { PREVIEW_DOCTOR } from '../../lib/featured';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const aBase = base;
export const aDocHref = (id: string) => (id === PREVIEW_DOCTOR ? `${base}/preview/a-doctor.html` : `${base}/${id}.html`);
export const initials = (name: string) => name.split(' ').slice(0, 2).map((p) => p[0]).join('');
export const doctorGroups = (d: Doctor) => [...new Set(d.departments.map((x) => deptById.get(x)?.group).filter((g): g is string => !!g))];

export const yearsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'год' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'года' : 'лет'; };
export const doctorsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'врач' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'врача' : 'врачей'; };

/** Popular lab tests with short patient-facing names (prices from the clinic's lab price list). */
const LAB: [RegExp, string][] = [
  [/Общеклинический развернутый анализ крови/i, 'Общий анализ крови с СОЭ'],
  [/уровня глюкозы/i, 'Глюкоза'],
  [/холестерина общего/i, 'Холестерин общий'],
  [/тироксина свободного/i, 'Т4 свободный'],
  [/витамина D/i, 'Витамин D'],
  [/железа сыворотки/i, 'Железо сыворотки'],
  [/уреазный дыхательный тест/i, 'Дыхательный тест на хеликобактер'],
];
export const labTop = () =>
  LAB.map(([re, name]) => { const hit = analyses.find((a) => re.test(a.name) && a.price); return hit ? { name, price: hit.price! } : null; }).filter((x): x is { name: string; price: number } => !!x);

/** Department groups with doctor counts and the lowest price. */
export function groupStats() {
  return groups.map((g) => {
    const deps = groupDepartments(g.id);
    const ids = new Set(deps.map((d) => d.id));
    const count = doctors.filter((d) => d.departments.some((x) => ids.has(x))).length;
    const prices = deps.map(deptFromPrice).filter((p): p is number => p != null);
    return { id: g.id, title: g.title, deps, count, from: prices.length ? Math.min(...prices) : null };
  });
}
