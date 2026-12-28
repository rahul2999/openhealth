import { Activity, Atom, Droplet, TestTubeDiagonal } from 'lucide-react'
import type { Entry } from '../lib/library'

export function Icon({ item }: { item: Entry }) {
  const key = item.group === 'diseases' ? item.category : item.group
  return (
    <span className={'icon ' + key}>
      {key === 'biomarkers' ? (
        <Atom />
      ) : key === 'Blood' ? (
        <Droplet />
      ) : key === 'tests' ? (
        <TestTubeDiagonal />
      ) : key === 'Thyroid' || key === 'Metabolic' ? (
        <svg
          aria-hidden="true"
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {key === 'Thyroid' ? (
            <path d="M10 10C6 3 1 3 3 9l1 8q1 6 6-1h4q5 7 6 1l1-8c2-6-3-6-7 1ZM10 10v6m4-6v6" />
          ) : (
            <>
              <rect x="5" y="2" width="14" height="17" rx="4" />
              <path d="M9 6h6v5H9zm2 9h2m-2 4v3h2v-3" />
            </>
          )}
        </svg>
      ) : (
        <Activity />
      )}
    </span>
  )
}
