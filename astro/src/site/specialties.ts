// Specialties a patient chooses from: the label on screen and the stems that find them in the doctors' roles.
// Shared by the booking form on the home page and the doctors catalogue.
export const SPECIALTIES: { label: string; stems: string[] }[] = [
  { label: 'ЛОР-врач', stems: ['оларинголог'] }, { label: 'Нейрохирург', stems: ['нейрохирург'] }, { label: 'Невролог', stems: ['невролог'] },
  { label: 'Кардиолог', stems: ['кардиолог', 'аритмолог'] }, { label: 'Терапевт', stems: ['терапевт'] }, { label: 'Педиатр', stems: ['педиатр'] },
  { label: 'Гинеколог', stems: ['гинеколог'] }, { label: 'Репродуктолог', stems: ['репродуктолог'] }, { label: 'Уролог', stems: ['уролог', 'андролог'] }, { label: 'Ортодонт', stems: ['ортодонт'] },
  { label: 'Стоматолог', stems: ['стоматолог'] }, { label: 'Травматолог-ортопед', stems: ['травматолог', 'ортопед'] }, { label: 'Эндокринолог', stems: ['эндокринолог'] },
  { label: 'Офтальмолог', stems: ['офтальмолог'] }, { label: 'Дерматолог', stems: ['дермат'] }, { label: 'Косметолог', stems: ['косметолог'] },
  { label: 'Гастроэнтеролог', stems: ['гастроэнтеролог'] }, { label: 'Флеболог', stems: ['флеболог'] }, { label: 'Маммолог', stems: ['маммолог'] },
  { label: 'Онколог', stems: ['онколог'] }, { label: 'Психотерапевт', stems: ['психотерапевт', 'психиатр'] }, { label: 'Ревматолог', stems: ['ревматолог'] },
  { label: 'Врач УЗИ', stems: ['узи', 'узд', 'ультразвук'] }, { label: 'Массажист', stems: ['массаж'] }, { label: 'Хирург', stems: ['хирург'] },
];
