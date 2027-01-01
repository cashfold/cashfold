'use client'

import { Button } from './button'

/** A labelled group of one-tap choices. Each is a toggle button (`aria-pressed`) with a 44px hit area; the row wraps. */
export function ChoiceChips({ label, choices, value, onChoose }: { label: string; choices: readonly { id: string; label: string }[]; value: string; onChoose: (id: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {choices.map((choice) => {
        const pressed = choice.id === value
        return (
          <Button key={choice.id} type="button" {...(pressed ? { color: 'primary' as const } : { outline: true as const })} aria-pressed={pressed} className="min-h-11 min-w-11 max-w-full" onClick={() => onChoose(choice.id)}>
            <span className="min-w-0 truncate">{choice.label}</span>
          </Button>
        )
      })}
    </div>
  )
}
