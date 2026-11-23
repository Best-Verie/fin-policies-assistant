# PROJECT REQUIREMENTS & TECHNICAL BLUEPRINT

## Rwanda Financial Policy Assistant

**Project Type:** Multilingual AI-powered policy information platform
**Languages:** English, French and Kinyarwanda
**Status:** Initial development
**Purpose:** Learning project

---

## 1. Project Overview

### Problem

Financial policies, regulations and guidelines in Rwanda are often published in lengthy, technical documents that can be difficult for citizens, entrepreneurs and businesses to understand.

Finding specific information across multiple documents can also be time-consuming.

### Proposed Solution

Develop a multilingual AI-powered platform that allows users to ask questions about Rwanda's financial policies and receive clear, simplified, source-grounded explanations in English, French or Kinyarwanda.

The system will use Retrieval-Augmented Generation (RAG) to retrieve relevant information from trusted policy documents before generating responses.

### Target Users

- Citizens seeking to understand financial regulations.
- Entrepreneurs and small-business owners.
- Students and researchers.
- Financial services professionals.
- Anyone seeking information about Rwanda's financial policies.

---

## 2. Document Sources and Requirements

The quality of the assistant depends on the quality and reliability of its source documents.

### Initial document sources

1. National Bank of Rwanda (BNR)
   - Financial sector regulations.
   - Banking regulations and guidelines.
   - Consumer protection regulations.
   - Payment systems regulations.
   - Financial inclusion policies.

2. Ministry of Finance and Economic Planning (MINECOFIN)
   - National financial policies.
   - Financial sector development strategies.
   - Public finance and economic policy documents.

3. Rwanda Revenue Authority (RRA)
   - Tax policies and regulations.
   - Taxpayer guidelines.
   - Tax compliance information.

4. Capital Market Authority (CMA)
   - Capital markets regulations.
   - Investment guidelines.
   - Investor protection information.

5. Other relevant official government institutions as the project expands.

### Document requirements

Each document should have:

- Document title.
- Publishing institution.
- Publication date.
- Document type.
- Version or amendment information, where available.
- Original language.
- Official source URL.
- Publication or effective date, where available.
- Document file (PDF initially).

**Important:** Distinguish between enacted laws, regulations, policy proposals, guidelines and explanatory publications. The assistant must not present a proposal as an active legal requirement.

---

## 3. Functional Requirements

### FR1: Multilingual Interaction

- Support English, French and Kinyarwanda.
- Allow users to ask questions in their preferred language.
- Generate answers in the requested language.
- Handle multilingual queries against documents published in different languages.

### FR2: Document Management

- Upload PDF documents.
- Extract text from documents.
- Process and divide documents into searchable chunks.
- Generate embeddings.
- Store document metadata and vector representations.
- Support document updates and version tracking.

### FR3: AI Question Answering

- Accept natural-language questions.
- Retrieve relevant document passages.
- Generate answers using retrieved information.
- Provide citations linking answers to source documents and relevant pages.
- Indicate when sufficient information cannot be found.
- Avoid inventing policies or legal requirements.

### FR4: Simplified Explanations

- Explain technical financial terminology.
- Provide summaries of policy provisions.
- Explain eligibility requirements and obligations.
- Allow users to request simpler explanations.

### FR5: Document Comparison (Future Feature)

- Compare different policy versions.
- Identify changes between documents.
- Explain the implications of identified changes without presenting interpretations as legal advice.

### FR6: Feedback

- Allow users to rate answers.
- Report incorrect or unsupported responses.
- Collect feedback for system evaluation.

---

## 4. Non-Functional Requirements

- **Accuracy:** Responses must be grounded in retrieved official documents.
- **Transparency:** Every substantive policy answer should provide traceable sources.
- **Security:** Protect user data and API credentials.
- **Performance:** Optimize document retrieval and response generation.
- **Scalability:** Support additional documents and institutions.
- **Reliability:** Handle API failures and unavailable documents gracefully.
- **Maintainability:** Use modular architecture and documented APIs.
- **Multilingual quality:** Evaluate answers independently in all three languages.

---

## 5. Technology Stack

### Frontend

- React.js
- TypeScript
- Tailwind CSS
- Axios or Fetch API

Purpose: User interface, multilingual interaction, document browsing and conversational experience.

### Backend

- Python
- FastAPI
- Pydantic

Purpose: API development, document processing, retrieval orchestration and AI integration.

### AI / LLM

- Anthropic Claude API

Initial capabilities:

- Question answering.
- Context-based generation.
- Structured outputs.
- Multilingual explanations.
- Prompt design.

### RAG and Retrieval

- Document chunking.
- Text embeddings.
- Semantic search.
- Retrieval-Augmented Generation.
- Hybrid search (future improvement).

### Embedding Model

- **Model:** `intfloat/multilingual-e5-base` (open source, runs locally via `sentence-transformers`).
- **Vector size:** 768 dimensions (pgvector column `vector(768)`).
- **Input prefixes (required):** `passage: ` for document chunks, `query: ` for user questions.
- **Normalization:** normalize embeddings and use cosine distance.
- **Chunk size limit:** keep chunks under 512 tokens (roughly 350–400 words), since the model truncates longer input.
- **Known risk:** Kinyarwanda retrieval quality is unproven. Test early with real questions; fall back to translating queries into English/French before search if needed.
- **Possible upgrade:** `BAAI/bge-m3` (longer context, sparse vectors for hybrid search). Switching requires changing the vector column to 1024 dimensions and re-embedding all chunks.

### Database

- PostgreSQL.
- pgvector extension.

Purpose:

- Store users and application data.
- Store document metadata.
- Store text chunks and embeddings.
- Support vector similarity searches.

### Agent Orchestration

- LangGraph (future exploration).

Initially, implement a straightforward RAG workflow. Introduce LangGraph when multi-step workflows, conditional routing or human escalation become necessary.

### Cloud and Deployment

- AWS S3: Document storage.
- AWS EC2 or another suitable hosting option: Application deployment.
- Docker: Application containerization.
- GitHub: Version control.
- GitHub Actions: CI/CD.

### Monitoring and Evaluation

- Langfuse: LLM tracing, monitoring and evaluation.
- PostHog: Product analytics and user behaviour.

---

## 6. Proposed System Architecture

1. User submits a question through the React application.
2. FastAPI receives the question.
3. The backend identifies the requested response language.
4. The retrieval component generates a query embedding.
5. PostgreSQL/pgvector retrieves relevant document chunks.
6. The backend constructs a prompt containing the question and retrieved context.
7. Claude API generates a grounded response.
8. The backend validates the response and its source references.
9. The frontend displays the answer, citations and relevant document information.

### Document Ingestion Pipeline

1. Administrator uploads a PDF.
2. Extract text and document metadata.
3. Clean and normalize extracted text.
4. Split text into meaningful chunks while preserving page references.
5. Generate embeddings.
6. Store chunks, embeddings and metadata in PostgreSQL.
7. Make the document available for retrieval.

---

## 7. Initial Database Entities

| Entity         | Purpose                                   |
| -------------- | ----------------------------------------- |
| Users          | User accounts and preferences             |
| Documents      | Document metadata and source information  |
| DocumentChunks | Extracted text and page references        |
| Embeddings     | Vector representations of document chunks |
| Conversations  | Conversation history                      |
| Messages       | User questions and AI responses           |
| Feedback       | User ratings and reported issues          |

Suggested relationships:

- One document has many document chunks.
- Each chunk has an embedding.
- One user can have multiple conversations.
- One conversation contains multiple messages.
- Feedback can reference an individual response.

---

## 8. Responsible AI Requirements

Because the application deals with financial regulations and public policies:

- Never fabricate legal provisions.
- Always provide source citations.
- Show publication and effective dates when available.
- Distinguish historical documents from currently applicable ones.
- Clearly communicate when documents conflict or are outdated.
- Avoid giving personalized financial or legal advice.
- Allow users to inspect the original source.
- Provide an explicit uncertainty response when evidence is insufficient.

---

## 9. Development Roadmap

### Phase 1: Foundation

- Set up React and TypeScript.
- Set up FastAPI.
- Configure PostgreSQL and pgvector.
- Establish GitHub repository and Docker environment.
- Integrate Anthropic Claude API.

### Phase 2: Document Intelligence

- Implement PDF uploads.
- Build document extraction and processing.
- Implement chunking and embeddings.
- Store document chunks and vectors.

### Phase 3: RAG Implementation

- Implement semantic retrieval.
- Build context construction.
- Generate answers using Claude.
- Add source citations and page references.
- Handle unsupported questions.

### Phase 4: Multilingual Capabilities

- Implement English, French and Kinyarwanda interactions.
- Test multilingual retrieval.
- Evaluate translation and explanation quality.
- Improve retrieval for cross-language queries.

### Phase 5: Product Development

- Build the conversational interface.
- Add document browsing.
- Add feedback mechanisms.
- Implement conversation history.

### Phase 6: Deployment and Evaluation

- Deploy the backend and frontend.
- Configure cloud document storage.
- Implement logging and monitoring.
- Evaluate response accuracy and retrieval quality.
- Conduct security and performance testing.

---

## 10. Initial MVP Scope

The first working version should support:

1. Uploading official PDF policy documents.
2. Processing and indexing documents.
3. Asking questions in English, French or Kinyarwanda.
4. Retrieving relevant passages.
5. Generating simplified answers using Claude.
6. Displaying citations and original document references.
7. Communicating when an answer cannot be supported by available sources.

Advanced agents, document comparisons, voice interaction and automated policy updates should remain outside the initial MVP.

---

## 11. Project Success Criteria

The MVP will be considered successful when:

- Users can ask questions in all three supported languages.
- Answers are grounded in indexed policy documents.
- Citations accurately identify source documents and pages.
- Unsupported questions do not result in fabricated answers.
- Retrieval quality is evaluated across the three languages.
- The application can be deployed and accessed through a web interface.

**Core Product Principle:** Help people understand Rwanda's financial policies through accessible, multilingual and verifiable information, without replacing official institutions or professional legal and financial advice.
