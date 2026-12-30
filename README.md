# JARVIS.AI — Your Personal AI Assistant

<p align="center">
  <strong>An intelligent, interactive personal assistant built with Next.js, TypeScript, MongoDB and Three.js.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react" />
  <img src="https://img.shields.io/badge/TypeScript-Ready-3178C6?logo=typescript" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb" />
  <img src="https://img.shields.io/badge/Status-Active-success" />
</p>

---

## Overview

**JARVIS.AI** is a personal AI assistant designed to provide an interactive conversational experience with memory, voice interaction and an evolving response system.

The application combines a custom rule-based intelligence engine with a modern sci-fi inspired interface. It can process user messages, respond using predefined intelligence rules, store knowledge and use feedback to improve its responses.

Unlike applications that depend on an external AI API, JARVIS.AI uses its own custom response engine and application-managed knowledge system.

## Features

### Intelligent Conversation
- Custom rule-based conversational engine.
- Intent detection and contextual responses.
- Interactive chat interface.
- Persistent conversation history.
- Clarification-based response handling.

### Knowledge Memory Center
- Store custom knowledge and information.
- Create, edit and delete memory entries.
- Manage stored knowledge through the dashboard.
- Use saved knowledge within the assistant's response system.

### Evolution System
- Submit feedback on assistant responses.
- Mark responses as helpful or not helpful.
- Generate improvement proposals from feedback.
- Review pending evolution proposals.
- Approve rules to activate improvements in the response engine.

### Voice Interaction
- Browser-based voice input using Speech Recognition.
- Text-to-speech response functionality.
- Interactive voice-enabled assistant experience.

### Modern Dashboard
- Secure authentication.
- Protected dashboard access.
- Conversation and system management.
- Knowledge memory management.
- Evolution proposal management.
- Dark sci-fi interface with cyan accents.

### Interactive UI
- Animated 3D assistant orb.
- Three.js-powered visual experience.
- Responsive interface.
- Modern navigation and chat layout.

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React.js, TypeScript |
| Styling | CSS, Tailwind CSS |
| Backend | Next.js API Routes |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JWT |
| 3D Graphics | Three.js, React Three Fiber |
| Icons | Lucide React |
| Voice | Web Speech API |

## Project Structure

```text
jarvis-ai/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   ├── chat/
│   │   │   ├── knowledge/
│   │   │   └── evolution/
│   │   ├── dashboard/
│   │   ├── login/
│   │   ├── signup/
│   │   ├── forgot-password/
│   │   ├── reset-password/
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   ├── lib/
│   └── models/
├── public/
├── .env.local
├── package.json
└── README.md
```

*Note: Update the structure above if your actual repository folders differ.*

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/JeminiVin/jarvis-ai.git
```

### 2. Navigate to the Project

```bash
cd jarvis-ai
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the root directory.

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
```

Add any additional variables required by your application's authentication or email functionality.

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## How the Evolution System Works

JARVIS.AI includes a feedback-driven improvement workflow:

1. The user interacts with the assistant.
2. The user provides feedback on a response.
3. The system generates an evolution proposal.
4. The proposal appears in the Evolution Center.
5. An approved proposal becomes an active response rule.
6. The assistant uses the approved rule in relevant conversations.

This allows the assistant's behavior to evolve through managed rules without relying on an external AI API.

## Security

- JWT-based authentication.
- Protected dashboard routes.
- Environment variables for sensitive configuration.
- Database-backed user and application data.

## Future Improvements

- More advanced natural language understanding.
- Improved contextual memory retrieval.
- Expanded voice assistant capabilities.
- More intelligent response generation.
- Additional integrations and automation features.
- Enhanced personalization and learning workflows.

## Author

**Vinayak Jaimini**

Full Stack Developer | MERN Stack | Next.js

GitHub: [@JeminiVin](https://github.com/JeminiVin)

---

<p align="center">
  <strong>JARVIS.AI — Building a smarter personal assistant.</strong>
</p>
