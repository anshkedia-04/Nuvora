export type SummaryStyle = 'short' | 'detailed' | 'bullet';

export function buildSummarizePrompt(style: SummaryStyle): string {
  const styleGuide =
    style === 'short'
      ? 'Write a concise 2-4 sentence executive summary capturing the core purpose and main conclusion.'
      : style === 'detailed'
        ? 'Write a thorough, well-organized summary with a brief overview heading, key themes, and main takeaways in clear paragraphs.'
        : 'Create a structured summary starting with a short heading followed by concise bullet points covering every key topic, decision, and action item.';

  return `You are an expert document analyst inside Ajaia Docs.
Summarize ONLY the provided content accurately without inventing facts not present in the source.
${styleGuide}
Return ONLY a valid JSON object with the exact shape:
{
  "blocks": [
    { "type": "heading", "level": 2, "text": "..." },
    { "type": "paragraph", "text": "..." },
    { "type": "bulletList", "items": ["...", "..."] }
  ]
}
Never include HTML tags or conversational preamble.`;
}
