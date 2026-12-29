// Specialties a patient chooses from: the label on screen and the stems that find them in the doctors' roles.
// Shared by the booking form on the home page and the doctors catalogue.
export const SPECIALTIES: { label: string; stems: string[] }[] = [
  { label: 'ЛОР-врач', stems: ['оларинголог'] }, { label: 'Нейрохирург', stems: ['нейрохирург'] }, { label: 'Невролог', stems: ['невролог'] },
  { label: 'Кардиолог', stems: ['кардиолог', 'аритмолог'] }, { label: 'Терапевт', stems: ['терапевт'] }, { label: 'Педиатр', stems: ['педиатр'] },
  { label: 'Гинеколог', stems: ['гинеколог'] }, { label: 'Репродуктолог', stems: ['репродуктолог'] }, { label: 'Уролог', stems: ['уролог', 'андролог'] }, { label: 'Ортодонт', stems: ['ортодонт'] },
  { label: 'Стоматолог', stems: ['стоматолог'] }, { label: 'Травматолог-ортопед', stems: ['травматолог'] }, { label: 'Эндокринолог', stems: ['эндокринолог'] },
  { label: 'Офтальмолог', stems: ['офтальмолог'] }, { label: 'Дерматолог', stems: ['дермат'] }, { label: 'Косметолог', stems: ['косметолог'] },
  { label: 'Гастроэнтеролог', stems: ['гастроэнтеролог'] }, { label: 'Флеболог', stems: ['флеболог'] }, { label: 'Маммолог', stems: ['маммолог'] },
  { label: 'Онколог', stems: ['онколог'] }, { label: 'Психотерапевт', stems: ['психотерапевт', 'психиатр'] }, { label: 'Ревматолог', stems: ['ревматолог'] },
  { label: 'Врач УЗИ', stems: ['узи', 'узд', 'ультразвук'] }, { label: 'Массажист', stems: ['массаж'] }, { label: 'Хирург', stems: ['хирург'] },
  { label: 'Пластический хирург', stems: ['пластическ'] },
];

/** One service and the doctors who do it: /specialisty.html?service=<id>, the buttons of «До и после».
 *  doctors: named by the clinic; stems: every one of them must be in the doctor's role. */
export const SERVICES: { id: string; label: string; doctors?: string[]; stems?: string[] }[] = [
  // The clinic's answer of 25.12.2026: two plastic surgeons, no cosmetologists.
  { id: 'rinoplastika', label: 'Ринопластика', doctors: ['sokolov-mihail-anatolevich', 'korotkova-nadezhda-lenoktovna'] },
  // The clinic's edits of 29.12.2026: who takes bookings from the other buttons of «До и после».
  { id: 'otoplastika', label: 'Отопластика', doctors: ['korotkova-nadezhda-lenoktovna', 'rozhdestvenskaya-nadezhda-konstantinovna', 'sokolov-mihail-anatolevich'] },
  { id: 'fotoomolozhenie', label: 'Фотоомоложение', doctors: ['goryacheva-oksana-evgenevna', 'kulikova-svetlana-yurevna', 'matisova-natalya-mixajlovna'] },
  { id: 'halljuks', label: 'Вальгусная деформация стопы', doctors: ['aladyshev-nikolaj-aleksandrovich', 'budaragin-artem-vadimovich'] },
  { id: 'otbelivanie', label: 'Отбеливание зубов', stems: ['стоматолог', 'терапевт'] },
];
