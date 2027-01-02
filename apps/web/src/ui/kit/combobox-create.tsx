'use client'

import { useRef } from 'react'
import { Combobox, ComboboxLabel, ComboboxOption } from './combobox'

/**
 * A combobox over existing names (payees, tags) that also offers to create the name being typed (FR-020). `createLabel` is the visible text of
 * the extra option ("Create ‘Coffee’"); choosing it calls `onChange` with the typed text, and the caller creates the record. Leaving the control
 * with text that was typed and not chosen calls `onChange` with that text too, so it is never dropped when the input resets (spec 023).
 */
export function ComboboxCreate({
  options,
  value,
  onChange,
  createLabel,
  onTextChange,
  toggleLabel,
  placeholder,
  autoFocus,
  'aria-label': ariaLabel,
  className,
}: {
  options: string[]
  value: string | null
  onChange: (value: string | null) => void
  createLabel: (typed: string) => string
  /** The text in the input as it is typed (chosen or not). */
  onTextChange?: (text: string) => void
  toggleLabel: string
  placeholder?: string
  autoFocus?: boolean
  'aria-label'?: string
  className?: string
}) {
  const typed = useRef('')
  return (
    <div
      data-slot="control"
      onKeyDownCapture={(event) => {
        // Escape takes back what was typed, as the input shows when it resets.
        if (event.key !== 'Escape' || typed.current === '') return
        typed.current = ''
        onTextChange?.(value ?? '')
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return
        const text = typed.current.trim()
        typed.current = ''
        if (text !== '') onChange(text)
      }}
    >
      <Combobox<string | null>
        options={options}
        value={value}
        onChange={(next) => {
          // Leaving the input can report `null` first; the typed text is still what the person means.
          if (next !== null) typed.current = ''
          onChange(next)
        }}
        displayValue={(v) => v ?? ''}
        createOption={(query) => query}
        toggleLabel={toggleLabel}
        onQueryChange={(text) => {
          typed.current = text
          onTextChange?.(text)
        }}
        {...(placeholder === undefined ? {} : { placeholder })}
        {...(autoFocus === undefined ? {} : { autoFocus })}
        {...(ariaLabel === undefined ? {} : { 'aria-label': ariaLabel })}
        {...(className === undefined ? {} : { className })}
      >
        {(option) => (
          <ComboboxOption value={option}>
            <ComboboxLabel>{options.includes(option) ? option : createLabel(option)}</ComboboxLabel>
          </ComboboxOption>
        )}
      </Combobox>
    </div>
  )
}
