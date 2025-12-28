# 3x - AI Council Research Chat

A multi-model AI research assistant that gets answers from multiple LLMs, has them cross-review each other anonymously, and synthesizes the best response.

## How It Works

### The Council Workflow

1. **Phase A: Independent Answers** - Your question is sent to multiple AI models (e.g., GPT-4o, Claude, Gemini) in parallel. Each model answers independently without seeing others' responses.

2. **Phase B: Anonymous Cross-Review** - Each model critiques the other answers anonymously (labeled as "Response A", "Response B", etc.) to prevent bias. They identify missing points, weak reasoning, and best ideas from others.

3. **Phase C: Judge Synthesis** - A judge model (auto-selected or user-chosen) synthesizes the best answer by combining insights from all models and resolving disagreements.

4. **Phase D: Web Verification** (optional) - Claims can be verified against web search results.

5. **Phase E: Final Answer + Living Summary** - The final synthesis is produced and a running research summary is maintained for follow-up questions.

### Follow-up Questions

When you ask follow-up questions, models receive:
- The accumulated **Living Summary** of your research
- **Open questions** suggested by the previous synthesis
- Your new question

This keeps context without sending full conversation history.

## Getting Started

### Prerequisites

- Node.js 20+ 
- MongoDB (local or cloud)
- OpenRouter API key

### Installation

```bash
# Clone and install
git clone <repo>
cd 3x.io
npm install

# Set up environment
cp .env.example .env.local
```

### Configure `.env.local`

```env
# MongoDB connection
MONGODB_URI=mongodb://localhost:27017/3x

# OpenRouter API key (get from https://openrouter.ai/keys)
OPENROUTER_API_KEY=sk-or-v1-your-key-here
```

### Run

```bash
# Start MongoDB (if local)
mongod

# Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Features

- **Multi-Model Council** - GPT-4o, Claude Opus/Sonnet, Gemini Pro, DeepSeek, Grok, Kimi, and more
- **Anonymous Review** - Models critique each other without knowing the source, eliminating brand bias
- **Thinking Models** - See chain-of-thought reasoning from models like DeepSeek R1, Claude with extended thinking
- **Token Cost Tracking** - Real-time display of input/output tokens and API costs
- **Living Summary** - Maintains research context across follow-up questions
- **Suggested Follow-ups** - AI-generated next questions to explore

## Project Structure

```
├── app/
│   ├── (protected)/       # Main app routes
│   │   ├── chat/          # New chat page
│   │   └── thread/[id]/   # Thread view
│   └── api/               # API routes
│       ├── thread/        # Thread CRUD
│       ├── run/           # Run management + SSE streaming
│       └── models/        # Available models
├── components/
│   ├── MessageComposer.js # Input + model selection
│   ├── ModelSelector.js   # Model picker dropdown
│   ├── RunCard.js         # Displays answers, critiques, synthesis
│   └── Sidebar.js         # Thread navigation
├── lib/
│   ├── models.js          # Model registry + API calls
│   ├── mongodb.js         # Database connection
│   ├── schemas.js         # Prompts + JSON parsing
│   └── orchestrator/
│       ├── runCouncil.js  # Main workflow orchestrator
│       ├── phases.js      # Individual phase implementations
│       └── judge.js       # Judge selection logic
```

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Database**: MongoDB
- **AI**: OpenRouter API via Vercel AI SDK
- **Styling**: Tailwind CSS 4
- **Streaming**: Server-Sent Events (SSE)
