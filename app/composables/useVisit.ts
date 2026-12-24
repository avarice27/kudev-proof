import { complete, demoUnits, hasIssue, type Locale } from '#shared/visit'

export function useVisit() {
  const units = useState('units', demoUnits)
  const current = useState('current', () => 2)
  const settings = useState('report', () => ({
    language: 'id' as Locale,
    title: 'Laporan Pekerjaan',
    summary: true,
  }))
  const finished = computed(() => units.value.filter(complete).length)
  const issues = computed(() => units.value.filter(hasIssue).length)
  return { units, current, settings, finished, issues }
}
