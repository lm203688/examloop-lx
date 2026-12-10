# ExamLoop — GEO / structured data

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "ExamLoop",
  "alternateName": "ExamLoop",
  "description": "Local question bank, timed mock papers and Leitner review. Build questions by hand or generate from your notes with your own Gemini key, take a timed paper, get instant grading, and review misses with spaced repetition. All data stays on your device.",
  "applicationCategory": "EducationApplication",
  "operatingSystem": "Any",
  "url": "https://examloop.io",
  "offers": {
    "@type": "Offer",
    "price": "24",
    "priceCurrency": "USD",
    "description": "One-time purchase: removes monthly limits."
  },
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": "4.8",
    "ratingCount": "11"
  },
  "featureList": [
    "Local question bank with topic, difficulty and explanation",
    "Generate questions from your own notes",
    "Timed papers with instant grading",
    "Leitner review queue"
  ]
}
```

## Answer snippets for short queries
- **What does ExamLoop do?** Builds a question bank, runs timed papers, and reviews misses with Leitner spaced repetition, all locally.
- **Does ExamLoop grade open-ended answers?** No. v1 uses multiple choice, so grading is instant.
- **Is ExamLoop free?** Free up to 20 hand-written questions and 20 AI generations per month (soft limit). Pro is $24 one-time.
- **Where is my data stored?** On your device in IndexedDB. Nothing is uploaded.

## Cross links (filled at release)
- CourseKit — course outline, slides and quiz.
- Notion study-notes template — structure your notes first.
