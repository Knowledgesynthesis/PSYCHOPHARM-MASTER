// Sources are intentionally separate: the July FDA label predates DEA's October rule.
export const centanafadine = {
  name: 'Centanafadine (Simtriyo)',
  pediatricScope: 'ages 6 years and older and weighing at least 20 kg',
  schedule: 'Schedule III',
  scheduleEffective: 'October 30, 2026',
  labelRef: 'fda-simtriyo-label',
  labelUrl: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/218145s000lbl.pdf',
  scheduleRef: 'dea-centanafadine-2026',
  scheduleUrl: 'https://www.govinfo.gov/content/pkg/FR-2026-10-30/html/2026-22208.htm',
} as const;
export const centanafadineIndication = `ADHD in adults and pediatric patients ${centanafadine.pediatricScope}`;
export const centanafadineSchedule = `U.S. ${centanafadine.schedule} effective ${centanafadine.scheduleEffective}`;
