# IdeaLab: Collaborative Brainstorming Platform Specification

## 1. Overview
IdeaLab is a real-time, collaborative web application designed to replicate the experience of brainstorming sessions over a physical whiteboard. It provides a dynamic canvas where users can generate ideas via a chat-like interface, which are then represented as sticky notes on the board. The platform leverages AI to intelligently group similar ideas and generate overarching theme titles, streamlining the organization of brainstorming sessions.

## 2. User Roles
- **Admin (Session Creator)**: Can create sessions, manage themes manually (e.g., place central theme titles), invite users, and manage board settings.
- **Participant (User)**: Can join sessions via invite link or SSO, submit ideas, and view the real-time board.

## 3. Core Features & Requirements

### 3.1 Authentication and Access
- **Single Sign-On (SSO)**: Users can authenticate using SSO (e.g., Google, GitHub, or enterprise SSO).
- **Invite Links**: Admins can generate unique URLs to share with participants. Clicking the link allows users to join the session (potentially as guests or prompting SSO).

### 3.2 Idea Input Interface
- **Docked Chat Window**: A chat-style interface docked on the right-hand side of the screen.
- **Rapid Input**: Users type their ideas into the chat input. Each submitted message instantly becomes a sticky note on the shared canvas.
- **Attribution**: (Optional) Sticky notes can show the avatar or initials of the user who submitted them.

### 3.3 The Collaborative Whiteboard (Canvas)
- **Infinite/Pan-and-Zoom Canvas**: The main area where sticky notes are displayed.
- **Visual Nodes**: Each idea is visualized as a sticky note.
- **Connection Arrows**: Users/Admins can draw connection lines or arrows between multiple sticky notes to show relationships.
- **Admin Theme Titles**: Admins can manually create and place "Theme Titles" (e.g., in the center of the screen) to guide the brainstorming direction.

### 3.4 AI-Powered Organization
- **Text Similarity & Segmentation**: As ideas are submitted, the system calculates text embeddings and uses clustering algorithms to physically group similar sticky notes together on the canvas.
- **Auto-Theming**: Once a cluster of ideas is formed, an LLM (Large Language Model) evaluates the text of the grouped sticky notes and generates a concise "Theme Title" to label the group.
- **Dynamic Re-grouping**: The board continuously updates and shifts sticky notes into relevant clusters as new ideas are added.

### 3.5 Real-Time Synchronization
- **WebSockets**: The application uses WebSockets to ensure that all participants see new sticky notes, movements, grouping, and arrows in real-time with ultra-low latency.

## 4. Technical Architecture Proposal

### 4.1 Frontend (Client-Side)
- **Framework**: React / Next.js
- **Styling**: Vanilla CSS or TailwindCSS with a focus on modern, vibrant aesthetics (glassmorphism for the chat panel, smooth micro-animations for note placement).
- **Canvas / Node Management**: A node-based UI library (e.g., `React Flow` or `TLDraw`) to handle the infinite canvas, sticky notes, dragging, zooming, and connection arrows.
- **Real-Time Client**: `Socket.io-client` or native WebSockets.

### 4.2 Backend (Server-Side)
- **Runtime**: Node.js
- **API & Real-Time**: Express.js combined with `Socket.io` for robust WebSocket connection management and event broadcasting.
- **Database**: PostgreSQL (for user data, session data, and persistent board states) or Firebase/Firestore.

### 4.3 AI & Machine Learning Services
- **Embeddings**: OpenAI `text-embedding-3-small` (or equivalent) to generate vector representations of each idea.
- **Clustering**: A lightweight clustering algorithm (e.g., DBSCAN or Agglomerative Clustering) running on the backend to determine groupings based on cosine similarity of the embeddings.
- **Theme Generation**: OpenAI `gpt-4o-mini` (or Google Gemini) invoked on a grouped cluster to generate the 2-4 word theme title.

## 5. Typical User Flow
1. **Creation**: Admin logs in via SSO, creates a new "Board", and places a central theme title (e.g., "Q3 Product Features").
2. **Invitation**: Admin copies the invite link and shares it with the team.
3. **Joining**: Team members click the link, authenticate, and enter the session.
4. **Ideation**: Participants use the right-hand chat window to rapid-fire ideas. 
5. **Real-Time Canvas**: Ideas pop onto the board as sticky notes.
6. **AI Organization**: The backend processes the ideas, detects 5 ideas about "User Onboarding", groups them physically on the board, and auto-generates a "User Onboarding" theme title above them.
7. **Refinement**: Admin and users draw arrows connecting a specific onboarding idea to another related sticky note.

## 6. Next Steps for Implementation
- Design the Database Schema (Users, Boards, Notes, Connections).
- Setup the Next.js scaffolding and React Flow canvas.
- Implement WebSocket events (Note Added, Note Moved, Arrow Created).
- Integrate the AI embedding and clustering logic pipeline.
