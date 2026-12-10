import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Decoupled AI provider interface for transcription and conversation analysis.
 * Never generates fake transcripts or fake sentiment when unconfigured.
 */
export class AiProvider {
  get name() {
    throw new Error('AI provider name must be implemented');
  }

  isConfigured() {
    return false;
  }

  async transcribeAudio(_params) {
    throw new Error('transcribeAudio() must be implemented');
  }

  async analyzeTranscript(_params) {
    throw new Error('analyzeTranscript() must be implemented');
  }
}

export class OpenAiCompatibleProvider extends AiProvider {
  get name() {
    return (env.ai.provider || 'UNCONFIGURED').toUpperCase();
  }

  isConfigured() {
    return Boolean(env.ai.provider && env.ai.apiKey);
  }

  ensureConfigured() {
    if (!this.isConfigured()) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'AI conversation intelligence provider is not configured'
      );
    }
  }

  async transcribeAudio({ transcriptOverride = null }) {
    this.ensureConfigured();
    if (transcriptOverride) {
      return { transcript: transcriptOverride };
    }
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'Audio stream transcription requires an accessible cloud recording storage URL and configured AI speech endpoint'
    );
  }

  async analyzeTranscript({ transcript }) {
    this.ensureConfigured();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const url = `${env.ai.baseUrl.replace(/\/$/, '')}/chat/completions`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.ai.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.ai.model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Analyze the sales call transcript and return JSON with keys: summary, sentiment (POSITIVE|NEUTRAL|NEGATIVE|MIXED), intent, objections (string[]), requirements (string[]), promisedActions (string[]), suggestedOutcome, recommendedNextAction, extractedCallbackDate (ISO string or null), qualityScore (0-100).',
            },
            { role: 'user', content: transcript },
          ],
        }),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          data?.error?.message || `AI analysis request failed (${response.status})`
        );
      }

      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          'AI provider returned an empty analysis response'
        );
      }

      return JSON.parse(content);
    } finally {
      clearTimeout(timeout);
    }
  }
}

export const aiProvider = new OpenAiCompatibleProvider();
