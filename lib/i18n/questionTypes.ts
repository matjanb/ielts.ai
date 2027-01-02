// The names of the question types, as the plan of the day shows them
// ("Practice: Form completion"). One list for the cabinet and the study plan:
// it used to be kept twice with five types, and the rest showed as raw ids.
// No imports here: the pages and the tests both read this file.

/** Question type in the database → its key in the `daily` texts. */
export const QUESTION_TYPE_KEY: Record<string, string> = {
  true_false: 'qtTrueFalse',
  multiple_choice: 'qtMultipleChoice',
  matching: 'qtMatching',
  matching_headings: 'qtMatchingHeadings',
  fill_blank: 'qtFillBlank',
  note_completion: 'qtNoteCompletion',
  form_completion: 'qtFormCompletion',
  table_completion: 'qtTableCompletion',
  summary_completion: 'qtSummaryCompletion',
  sentence_completion: 'qtSentenceCompletion',
  flow_chart_completion: 'qtFlowChartCompletion',
  map_labelling: 'qtMapLabelling',
  diagram_labelling: 'qtDiagramLabelling',
  short_answer: 'qtShortAnswer',
}

/** The name of a type in the reader's language. A type added later reads as words, never as an id. */
export function questionTypeName(t: (key: string) => string, type: string): string {
  const key = QUESTION_TYPE_KEY[type]
  if (key) return t('daily.' + key)
  const words = type.replace(/_/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
