/**
 * Structured output schemas for the AI Council workflow
 * These define the expected JSON structure from each phase
 */

// Schema for Phase A - Independent Answers
export const AnswerSchema = {
  answerMarkdown: 'string - The main answer in markdown format',
  keyPoints: ['string - Key points extracted from the answer'],
  assumptions: ['string - Assumptions made in formulating the answer'],
  risks: ['string - Potential risks or caveats'],
  confidence: 'number 0-1 - Confidence level in the answer',
  questionsToClarify: ['string - Questions that would help improve the answer'],
};

// Schema for Phase B - Cross-Review Critiques
export const CritiqueSchema = {
  missingPoints: ['string - Important points that other answers missed'],
  weakReasoning: ['string - Areas where reasoning could be stronger'],
  disagreements: ['string - Specific points of disagreement with other answers'],
  bestIdeasFromOthers: ['string - Strong ideas worth incorporating from other answers'],
  suggestedImprovements: ['string - Concrete suggestions to improve the answers'],
};

// Schema for Phase C/E - Judge Synthesis
export const SynthesisSchema = {
  finalAnswerMarkdown: 'string - The synthesized final answer in markdown',
  resolvedDisagreements: ['string - How disagreements between models were resolved'],
  remainingUncertainty: ['string - Areas that still have uncertainty'],
  assumptionsThatStillHold: ['string - Assumptions that remain valid'],
  verificationTargets: ['string - Specific claims that should be verified'],
  suggestedNextQuestions: ['string - Good follow-up questions to ask'],
  changesSinceLastSummary: ['string - What changed from the previous summary'],
};

// Schema for Phase D - Verification Results
export const VerificationSchema = {
  verified: [
    {
      claim: 'string - The original claim',
      sources: ['string - URLs or citations supporting the claim'],
      confidence: 'number 0-1 - Confidence in verification',
    },
  ],
  corrected: [
    {
      originalClaim: 'string - The original incorrect claim',
      correctedClaim: 'string - The corrected version',
      sources: ['string - URLs or citations for the correction'],
    },
  ],
  unverified: ['string - Claims that could not be verified'],
};

// Schema for Living Summary (thread state)
export const LivingSummarySchema = {
  summary: 'string - Current understanding of the research topic',
  agreedFacts: ['string - Facts agreed upon by the council'],
  assumptions: ['string - Working assumptions'],
  openQuestions: ['string - Questions still to be answered'],
  citations: [
    {
      url: 'string - Source URL',
      title: 'string - Source title',
      usedFor: 'string - What this source was used to support',
    },
  ],
};

/**
 * Generate prompt instructions for structured JSON output
 */
export function getAnswerPrompt(question, livingSummary, openQuestions) {
  return `You are part of an AI research council. Answer the following question thoroughly and analytically.

${livingSummary ? `CONTEXT FROM PREVIOUS DISCUSSION:
${livingSummary}

OPEN QUESTIONS TO CONSIDER:
${openQuestions?.join('\n') || 'None'}

` : ''}QUESTION: ${question}

Respond with a JSON object following this exact structure:
{
  "answerMarkdown": "Your detailed answer in markdown format",
  "keyPoints": ["Key point 1", "Key point 2", ...],
  "assumptions": ["Assumption 1", "Assumption 2", ...],
  "risks": ["Risk or caveat 1", "Risk or caveat 2", ...],
  "confidence": 0.0 to 1.0,
  "questionsToClarify": ["Question 1", "Question 2", ...]
}

Be thorough, analytical, and honest about uncertainty. Provide concrete, actionable insights.`;
}

export function getCritiquePrompt(originalQuestion, allAnswers, currentModelKey) {
  // Create consistent anonymous labels across all phases
  // First, map ALL models to their global labels (A, B, C, etc.)
  const allModelKeys = Object.keys(allAnswers);
  const globalLabelMap = {};
  allModelKeys.forEach((key, index) => {
    globalLabelMap[key] = String.fromCharCode(65 + index); // A, B, C, etc.
  });
  
  // Get current model's label for the prompt
  const currentModelLabel = globalLabelMap[currentModelKey];
  
  // Filter to only other models' answers, but keep their global labels
  const otherAnswers = Object.entries(allAnswers)
    .filter(([key]) => key !== currentModelKey)
    .map(([key, answer]) => {
      const label = globalLabelMap[key]; // Use consistent global label
      return `### Response ${label}:\n${answer.answerMarkdown || answer.text}`;
    })
    .join('\n\n');

  return `You are Reviewer ${currentModelLabel}, reviewing answers from other AI researchers on this question. The responses are anonymized to ensure unbiased evaluation.

ORIGINAL QUESTION: ${originalQuestion}

OTHER RESEARCHERS' RESPONSES (you are reviewing these, not your own):
${otherAnswers}

Provide a structured critique of the responses shown above. Be constructive but thorough in identifying weaknesses and strengths. Refer to responses by their letter (${allModelKeys.filter(k => k !== currentModelKey).map(k => globalLabelMap[k]).join(', ')}).

Respond with a JSON object following this exact structure:
{
  "missingPoints": ["Point that was missed 1", ...],
  "weakReasoning": ["Area of weak reasoning 1", ...],
  "disagreements": ["I disagree with Response A because Y", ...],
  "bestIdeasFromOthers": ["Good idea from Response B", ...],
  "suggestedImprovements": ["Improvement suggestion 1", ...]
}`;
}

export function getSynthesisPrompt(originalQuestion, answers, critiques, livingSummary, isVerified = false, verificationResults = null) {
  // Create consistent anonymous labels for all responses
  const answerEntries = Object.entries(answers);
  const modelIndexMap = {}; // Map model keys to anonymous labels
  answerEntries.forEach(([key], index) => {
    modelIndexMap[key] = String.fromCharCode(65 + index); // A, B, C, etc.
  });

  const answersText = answerEntries
    .map(([key, answer]) => `### Response ${modelIndexMap[key]}:\n${answer.answerMarkdown || answer.text}`)
    .join('\n\n');

  const critiquesText = Object.entries(critiques)
    .map(([key, critique]) => `### Critique from Reviewer ${modelIndexMap[key]}:\n${JSON.stringify(critique, null, 2)}`)
    .join('\n\n');

  let verificationText = '';
  if (isVerified && verificationResults) {
    verificationText = `
VERIFICATION RESULTS:
${JSON.stringify(verificationResults, null, 2)}

Incorporate these verification results into your final synthesis. Cite sources where appropriate.
`;
  }

  return `You are the judge synthesizing the best answer from multiple anonymized AI responses. Focus purely on the quality of ideas, not their source.

ORIGINAL QUESTION: ${originalQuestion}

${livingSummary ? `PREVIOUS CONTEXT:\n${livingSummary}\n` : ''}

ANONYMIZED RESPONSES:
${answersText}

ANONYMIZED CRITIQUES:
${critiquesText}
${verificationText}

Create a comprehensive synthesis that:
1. Combines the best insights from all responses
2. Resolves disagreements with clear reasoning
3. Acknowledges remaining uncertainty
4. Identifies claims that need verification (if not already verified)

Respond with a JSON object following this exact structure:
{
  "finalAnswerMarkdown": "The synthesized answer in markdown",
  "resolvedDisagreements": ["How disagreement X was resolved", ...],
  "remainingUncertainty": ["Uncertain area 1", ...],
  "assumptionsThatStillHold": ["Valid assumption 1", ...],
  "verificationTargets": ["Claim to verify 1", ...],
  "suggestedNextQuestions": ["Follow-up question 1", ...],
  "changesSinceLastSummary": ["Change 1", ...]
}`;
}

/**
 * Parse JSON from model response, handling common issues
 */
export function parseModelJson(text) {
  if (!text) return null;

  try {
    // Try direct parse first
    return JSON.parse(text);
  } catch (e) {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch (e2) {
        // Fall through
      }
    }

    // Try to find JSON object in text
    const objectMatch = text.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch (e3) {
        // Fall through
      }
    }

    return null;
  }
}

/**
 * Validate parsed output against expected schema fields
 */
export function validateSchema(parsed, schemaType) {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, missing: ['entire response'] };
  }

  let requiredFields = [];
  switch (schemaType) {
    case 'answer':
      requiredFields = ['answerMarkdown', 'keyPoints', 'confidence'];
      break;
    case 'critique':
      requiredFields = ['missingPoints', 'disagreements', 'suggestedImprovements'];
      break;
    case 'synthesis':
      requiredFields = ['finalAnswerMarkdown', 'verificationTargets'];
      break;
    default:
      return { valid: true, missing: [] };
  }

  const missing = requiredFields.filter((field) => !(field in parsed));
  return {
    valid: missing.length === 0,
    missing,
  };
}

