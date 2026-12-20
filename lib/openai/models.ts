// Every OpenAI model the site uses, in one place. OpenAI retires models on a
// schedule (https://developers.openai.com/api/docs/deprecations), so a swap must
// be a one-line change here, never a hunt through the routes.

export const MODELS = {
  /** Essays, study plan, coach, explanations, the Telegram digest. */
  text: 'gpt-6-luna',
  /** Hears the recording: Speaking pronunciation and fluency. */
  audio: 'gpt-audio-1.5',
  /** Live voice: the Speaking examiner and the AI coach. */
  realtime: 'gpt-realtime-2.1-mini',
  /** Subtitles of the live conversation (works over the browser's WebRTC). */
  liveTranscribe: 'gpt-live-transcribe',
  /** Transcript of a finished recording. */
  transcribe: 'gpt-transcribe',
} as const

/** Quick text: no hidden reasoning, so `temperature` is allowed. */
export function fastText(maxTokens: number, temperature: number) {
  return {
    model: MODELS.text,
    reasoning_effort: 'none' as const,
    temperature,
    max_completion_tokens: maxTokens,
  }
}

/**
 * Grading: the model thinks before it answers. Reasoning models reject
 * `temperature`, and the hidden reasoning counts towards the token cap, hence
 * the headroom on top of the visible answer.
 */
export function carefulText(maxTokens: number) {
  return {
    model: MODELS.text,
    reasoning_effort: 'low' as const,
    max_completion_tokens: maxTokens + 4000,
  }
}
