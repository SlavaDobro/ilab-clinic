// Hand-picked content for the home page previews (from the real price lists).
import { deptById, doctorById, type PriceItem, type Doctor } from './data';

function findPrices(deptId: string, patterns: RegExp[]): PriceItem[] {
  const d = deptById.get(deptId);
  if (!d) return [];
  const all = d.prices.flatMap((pl) => pl.sections.flatMap((s) => s.items)).filter((i) => i.price);
  const out: PriceItem[] = [];
  for (const re of patterns) {
    const hit = all.find((i) => re.test(i.name) && !out.includes(i));
    if (hit) out.push(hit);
  }
  return out;
}

/** Shorter display names for long price-list titles. */
export const shortPriceName = (n: string) =>
  n
    .replace(/^Магнитно-резонансная томография( МРТ)?/i, 'МРТ')
    .replace(/^Компьютерная томография/i, 'КТ')
    .replace(/,?\s*1[.,]5\s?Тл/i, '')
    .replace(/\s+/g, ' ')
    .trim();

export const diagnosticsTop = () =>
  findPrices('diagnosticheskoe-otdelenie', [/МРТ головного мозга, 1/i, /пояснично-крестцового/i, /коленного сустава/i, /шейного отдела позвоночника/i, /органов брюшной полости, 1/i, /малого таза/i]);

// Real prices from the dental price list, with patient-friendly labels.
const DENTAL: [RegExp, string][] = [
  [/стоматолога-ортодонта .* первичный/i, 'Консультация ортодонта'],
  [/Air-Flow \(пескоструем\) с 1-й челюсти/i, 'Профессиональная гигиена Air-Flow, 1 челюсть'],
  [/пломбой светового отверждения/i, 'Пломба светового отверждения'],
  [/брекет-системы металлической США, 1 челюсть/i, 'Брекеты металлические, 1 челюсть'],
  [/имплантация системы «IMPLANTIUM»/i, 'Имплантация, система Implantium'],
  [/безметалловой коронкой из диоксида циркония/i, 'Коронка из диоксида циркония'],
];
export const dentalTop = () => {
  const items = findPrices('stomatologiya', DENTAL.map(([re]) => re));
  return items.map((i) => ({ ...i, name: DENTAL.find(([re]) => re.test(i.name))![1] }));
};

export const pickDoctors = (ids: string[]): Doctor[] => ids.map((id) => doctorById.get(id)).filter((d): d is Doctor => !!d);

export const HOME_DOCTORS = [
  'zhdanov-sergej-evgenevich',
  'kazakova-anna-viktorovna',
  'makarycheva-darya-aleksandrovna',
  'sedova-ekaterina-valerevna',
  'krupko-aleksej-vladimirovich',
  'illarionova-natalya-aleksandrovna',
  'peshexonova-elena-nikolaevna',
  'polyakova-nataliya-vyacheslavovna',
];

export const HINTS = ['МРТ', 'Стоматолог', 'Анализ крови', 'Педиатр'];
export const PREVIEW_DOCTOR = 'zhdanov-sergej-evgenevich';
