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
    .replace(/^Магнитн?о-резонансная томография( МРТ)?/i, 'МРТ')
    .replace(/^Магнитн?о-резонансная ангиография/i, 'МР-ангиография')
    .replace(/\s*\(без стоимости контраста\)/i, '')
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

// ---------- MRI / CT body map ----------
// Studies are matched in the diagnostics price list; texts are general and are checked by the clinic's doctors.
export interface ScanStudy { name: string; price: number }
export interface ScanZone { id: string; title: string; hint: string; mri: ScanStudy[]; ct: ScanStudy[]; mriWhen: string; ctWhen: string }
const ZONES: { id: string; title: string; hint: string; mri: RegExp[]; ct: RegExp[]; mriWhen: string; ctWhen: string }[] = [
  { id: 'head', title: 'Голова', hint: 'Мозг, гипофиз, пазухи, глазницы', mri: [/МРТ головного мозга, 1/i, /гипофиза/i, /глазницы/i, /лицевого отдела черепа/i], ct: [/^КТ головного мозга/i, /^КТ придаточных пазух/i, /^КТ височной кости/i, /^КТ челюстно-лицевой/i],
    mriWhen: 'Головные боли и головокружения, нарушения памяти и сна, после инсульта и травм, контроль после лечения.', ctWhen: 'Травмы головы, синуситы, состояние костей черепа и височной кости, подготовка к операции.' },
  { id: 'neck', title: 'Шея', hint: 'Мягкие ткани, сосуды, гортань', mri: [/томография шеи/i, /сосудов шеи/i], ct: [/^КТ шеи/i, /^КТ гортани/i, /^КТ верхних дыхательных путей/i],
    mriWhen: 'Образования в мягких тканях шеи, лимфоузлы, состояние сосудов шеи при головокружениях.', ctWhen: 'Образования шеи и гортани, затруднённое дыхание или глотание.' },
  { id: 'spine', title: 'Позвоночник', hint: 'Шейный, грудной, поясничный отделы', mri: [/позвоночника \(один отдел\)/i], ct: [/^КТ позвоночника, один отдел/i, /^Компьютерная томография пояснично-крестцового/i, /^КТ двух отделов позвоночного/i],
    mriWhen: 'Боли в спине и шее, онемение рук и ног, грыжи и протрузии дисков, контроль после лечения.', ctWhen: 'Травмы и переломы позвонков, состояние костной ткани, подготовка к операции.' },
  { id: 'chest', title: 'Грудная клетка', hint: 'Лёгкие, бронхи, средостение', mri: [], ct: [/^КТ легких/i, /^КТ органов грудной полости/i, /^КТ бронхов/i, /^КТ органов средостения/i],
    mriWhen: '', ctWhen: 'Кашель и одышка, после пневмонии, образования в лёгких, плановая проверка курильщиков.' },
  { id: 'abdomen', title: 'Живот', hint: 'Печень, почки, брюшная полость', mri: [/МРТ органов брюшной полости, 1/i, /МРТ печени/i, /МРТ почек/i], ct: [/брюшного отдела аорты/i],
    mriWhen: 'Изменения печени, поджелудочной железы и почек, найденные на УЗИ, боли в животе.', ctWhen: 'Состояние брюшной аорты и крупных сосудов (с контрастом).' },
  { id: 'pelvis', title: 'Малый таз', hint: 'Органы малого таза, кости таза', mri: [/МРТ органов малого таза/i], ct: [/^КТ органов малого таза|^МСКТ органов малого таза/i, /^СКТ костей таза/i],
    mriWhen: 'Заболевания матки и яичников, предстательной железы, мочевого пузыря.', ctWhen: 'Травмы и изменения костей таза, образования органов малого таза.' },
  { id: 'joints', title: 'Суставы', hint: 'Колени, плечи, бёдра, ВНЧС', mri: [/МРТ коленного сустава/i, /одного сустава/i, /тазобедренных суставов/i], ct: [/^КТ сустава/i, /^КТ височно-нижнечелюстных/i],
    mriWhen: 'Боль и отёк сустава, травмы связок, менисков и хряща, спортивные травмы.', ctWhen: 'Переломы и изменения костей в суставе, подготовка к эндопротезированию.' },
  { id: 'limbs', title: 'Кости и мягкие ткани', hint: 'Руки, ноги, мягкие ткани', mri: [/МРТ мягких тканей/i], ct: [/^КТ кости$/i, /^КТ нижней конечности \(натив/i, /^КТ верхней конечности \(свободная/i],
    mriWhen: 'Образования и воспаления мягких тканей, повреждения мышц.', ctWhen: 'Переломы, в том числе сложные, контроль сращения костей.' },
];
export function scanZones(): ScanZone[] {
  const d = deptById.get('diagnosticheskoe-otdelenie');
  const all = (d?.prices ?? []).flatMap((pl) => pl.sections.flatMap((s) => s.items)).filter((i) => i.price && i.price > 0);
  const pick = (res: RegExp[]) => {
    const out: ScanStudy[] = [];
    for (const re of res) {
      const hit = all.find((i) => re.test(i.name) && !out.some((o) => o.name === shortPriceName(i.name)));
      if (hit) out.push({ name: shortPriceName(hit.name).replace(/\s*\(натив\)/i, ''), price: hit.price! });
    }
    return out;
  };
  return ZONES.map((z) => ({ id: z.id, title: z.title, hint: z.hint, mri: pick(z.mri), ct: pick(z.ct), mriWhen: z.mriWhen, ctWhen: z.ctWhen }));
}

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

export const HINTS = ['МРТ', 'Стоматолог', 'Анализ крови', 'Болит спина'];
export const PREVIEW_DOCTOR = 'zhdanov-sergej-evgenevich';
