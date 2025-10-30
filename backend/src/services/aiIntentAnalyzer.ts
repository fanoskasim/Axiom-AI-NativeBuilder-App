import { AIGateway } from './aiGateway';
import { logger } from '@axiom/shared-layer';

/**
 * Enhanced Intent with AI Analysis
 */
export interface AIIntent {
  type: 'build' | 'chat' | 'clarify' | 'unknown';
  confidence: number;
  
  // Build-specific fields
  projectType?: string; // Any string, not limited to templates
  projectDescription?: string;
  techStack?: string[];
  features?: string[];
  requirements?: string[];
  
  // Clarification fields
  needsClarification?: boolean;
  clarificationQuestions?: string[];
  missingInfo?: string[];
  
  // Context
  analysisReasoning?: string;
  suggestedApproach?: string;
}

/**
 * AI-Powered Intent Analyzer
 * 
 * Uses Gemini AI to understand user intent and context deeply.
 * Can handle any project type, not just predefined templates.
 */
export class AIIntentAnalyzer {
  private aiGateway: AIGateway;

  constructor() {
    this.aiGateway = new AIGateway();
  }

  /**
   * Analyze user message using AI to understand context and intent
   */
  async analyzeIntent(
    message: string,
    conversationHistory?: string
  ): Promise<AIIntent> {
    try {
      const prompt = this.buildAnalysisPrompt(message, conversationHistory);
      
      logger.info('Analyzing intent with AI', {
        messageLength: message.length,
        hasHistory: !!conversationHistory,
      });

      // Call AI to analyze intent
      const response = await this.aiGateway.chat({
        message: prompt,
        temperature: 0.3, // Lower temperature for more consistent analysis
      });

      // Parse AI response
      const intent = this.parseAIResponse(response, message);
      
      logger.info('AI intent analysis complete', {
        type: intent.type,
        confidence: intent.confidence,
        needsClarification: intent.needsClarification,
        projectType: intent.projectType,
      });

      return intent;
    } catch (error: any) {
      logger.error('Failed to analyze intent with AI', {
        error: error.message,
        stack: error.stack,
      });

      // Fallback to basic detection
      return this.fallbackAnalysis(message);
    }
  }

  /**
   * Build prompt for AI intent analysis
   */
  private buildAnalysisPrompt(message: string, conversationHistory?: string): string {
    return `You are an intelligent software project analyst for Axiom Studio's Autonomous Project Builder (APB).

${conversationHistory ? `=== PREVIOUS CONVERSATION ===\n${conversationHistory}\n\n` : ''}

=== USER'S CURRENT MESSAGE ===
"${message}"

=== YOUR MISSION ===
Understand what the user wants to build, even from vague descriptions. Be intelligent, not robotic.

CRITICAL RULES:
0. 💬 DETECT CASUAL CONVERSATION: If the message is a greeting ("hi", "hello", "how are you"), casual question, or simple acknowledgment, return type "chat" with high confidence. Do NOT treat greetings as project requests!

1. 🎯 INFER PROJECT TYPE from context clues:
   - "for my small business" → business website/management app
   - "customers forgetting appointments" → appointment reminder system
   - "red button that plays music" → interactive web page/music player
   - "dashboard with analytics" → analytics dashboard
   - "React Native app with Firebase" → mobile app

2. 🧠 USE COMMON SENSE to fill gaps:
   - "website for me" → portfolio website (default: about, projects, contact)
   - "build for my restaurant" → restaurant website (menu, hours, location, reservations)
   - "track workout progress" → fitness tracking app (exercises, progress charts, history)
   - "appointment solution" → booking/reminder system (calendar, notifications, customer management)

3. ⚡ ONLY ASK CLARIFICATION if request is TRULY ambiguous:
   ✅ OK to build directly: "build calculator", "website", "dashboard", "todo app", "button that plays music"
   ✅ OK to build directly: "something for my restaurant" (infer: restaurant website)
   ✅ OK to build directly: "customers forgetting appointments" (infer: reminder system)
   ❌ Need clarification: "build something cool" (no context at all)
   ❌ Need clarification: "make an app" (no hint about purpose)

4. 🎨 EXTRACT TECH STACK from explicit mentions:
   - "React Native app" → ["React Native", "TypeScript", "Expo"]
   - "with Firebase auth" → add ["Firebase Authentication"]
   - "tracks workout" → add storage solution

=== RESPONSE FORMAT (JSON ONLY) ===
{
  "type": "build" | "chat",
  "confidence": 0.0-1.0,
  "needsClarification": boolean,
  "projectType": "specific descriptive name (e.g., 'restaurant website', 'appointment booking system', 'interactive music player')",
  "projectDescription": "detailed inferred description",
  "techStack": ["inferred or explicit technologies"],
  "features": ["inferred features based on project type"],
  "requirements": ["technical requirements"],
  "clarificationQuestions": ["only if truly needed"],
  "missingInfo": ["only critical gaps"],
  "analysisReasoning": "explain your intelligent inference",
  "suggestedApproach": "how to build this"
}

=== SMART INFERENCE EXAMPLES ===

📝 Input: "Build something for my small business"
{
  "type": "build",
  "confidence": 0.75,
  "needsClarification": false,
  "projectType": "small business website",
  "projectDescription": "Professional website for small business showcasing services, contact info, and brand",
  "features": ["homepage with services", "about section", "contact form", "business hours", "location map", "responsive design"],
  "techStack": ["HTML", "CSS", "JavaScript", "Responsive Design"],
  "analysisReasoning": "Inferred business website as most common need for small businesses online"
}

📝 Input: "Create a React Native app with Expo, TypeScript, and Firebase auth that tracks workout progress"
{
  "type": "build",
  "confidence": 0.95,
  "needsClarification": false,
  "projectType": "fitness tracking mobile app",
  "projectDescription": "Mobile fitness app with user authentication and workout progress tracking",
  "features": ["user login/signup with Firebase", "log workouts", "track progress over time", "view workout history", "progress charts", "exercise library"],
  "techStack": ["React Native", "TypeScript", "Expo", "Firebase Authentication", "Firebase Firestore"],
  "analysisReasoning": "Explicitly mentioned tech stack with clear purpose: track workout progress"
}

📝 Input: "I need a dashboard with real-time analytics, user management, and export to PDF functionality"
{
  "type": "build",
  "confidence": 0.92,
  "needsClarification": false,
  "projectType": "admin analytics dashboard",
  "projectDescription": "Real-time analytics dashboard with user management and PDF export capabilities",
  "features": ["real-time data visualization", "user management panel", "PDF export", "charts and graphs", "responsive design"],
  "techStack": ["React", "TypeScript", "Chart.js", "Node.js", "WebSocket for real-time", "PDF library"],
  "analysisReasoning": "Clearly defined requirements with specific features mentioned"
}

📝 Input: "My customers keep forgetting their appointments - build a solution"
{
  "type": "build",
  "confidence": 0.85,
  "needsClarification": false,
  "projectType": "appointment reminder system",
  "projectDescription": "Automated appointment booking and reminder system to reduce no-shows",
  "features": ["appointment booking", "automated email/SMS reminders", "customer management", "calendar view", "reminder scheduling", "notification preferences"],
  "techStack": ["React", "TypeScript", "Node.js", "Calendar API", "Email/SMS service", "PostgreSQL"],
  "analysisReasoning": "Problem clearly stated: customers forget appointments. Solution: reminder system with booking capability"
}

📝 Input: "Make me a red button that plays music when clicked"
{
  "type": "build",
  "confidence": 0.9,
  "needsClarification": false,
  "projectType": "interactive music player web page",
  "projectDescription": "Simple interactive web page with a red button that plays music on click",
  "features": ["red button UI", "audio playback on click", "play/pause control", "simple clean design"],
  "techStack": ["HTML", "CSS", "JavaScript", "Web Audio API"],
  "analysisReasoning": "Simple, clear request: interactive button with audio. Classic beginner web project"
}

📝 Input: "build something cool"
{
  "type": "build",
  "confidence": 0.4,
  "needsClarification": true,
  "projectType": "custom application",
  "clarificationQuestions": ["What kind of project interests you? (website, mobile app, game, tool, etc.)", "What problem should it solve or what should it do?", "Who will use it?"],
  "analysisReasoning": "Too vague - no context about purpose, type, or audience"
}

Now analyze the user's message using intelligent inference. Respond ONLY with valid JSON.`;
  }

  /**
   * Parse AI response into structured intent
   */
  private parseAIResponse(aiResponse: string, originalMessage: string): AIIntent {
    try {
      // Extract JSON from response (handle markdown code blocks)
      let jsonStr = aiResponse.trim();
      
      // Remove markdown code blocks if present
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
      } else if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/```\s*/g, '').replace(/```\s*$/g, '');
      }

      const parsed = JSON.parse(jsonStr);

      return {
        type: parsed.type || 'unknown',
        confidence: parsed.confidence || 0.5,
        projectType: parsed.projectType,
        projectDescription: parsed.projectDescription,
        techStack: parsed.techStack || [],
        features: parsed.features || [],
        requirements: parsed.requirements || [],
        needsClarification: parsed.needsClarification || false,
        clarificationQuestions: parsed.clarificationQuestions || [],
        missingInfo: parsed.missingInfo || [],
        analysisReasoning: parsed.analysisReasoning,
        suggestedApproach: parsed.suggestedApproach,
      };
    } catch (error: any) {
      logger.error('Failed to parse AI intent response', {
        error: error.message,
        response: aiResponse.substring(0, 200),
      });

      // Fallback parsing
      return this.fallbackAnalysis(originalMessage);
    }
  }

  /**
   * Fallback analysis when AI fails
   * Enhanced with intelligent inference - NEVER returns generic "custom application"
   */
  private fallbackAnalysis(message: string): AIIntent {
    const lowerMessage = message.toLowerCase();

    // Check for casual conversation first (greetings, questions, etc.)
    const greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'greetings'];
    const casualQuestions = ['how are you', 'what\'s up', 'how\'s it going', 'wassup'];
    const simpleResponses = ['yes', 'no', 'ok', 'okay', 'thanks', 'thank you'];
    
    const isGreeting = greetings.some(g => lowerMessage === g || lowerMessage.startsWith(g));
    const isCasualQuestion = casualQuestions.some(q => lowerMessage.includes(q));
    const isSimpleResponse = simpleResponses.some(r => lowerMessage === r || lowerMessage === r + '.');
    
    // If it's casual conversation, return chat type
    if (isGreeting || isCasualQuestion || isSimpleResponse) {
      return {
        type: 'chat',
        confidence: 0.95,
        analysisReasoning: 'Detected casual conversation - greeting or question',
      };
    }

    // Simple keyword detection
    const buildKeywords = ['build', 'create', 'make', 'generate', 'develop', 'design', 'need', 'want'];
    const hasBuildKeyword = buildKeywords.some(kw => lowerMessage.includes(kw));

    if (hasBuildKeyword) {
      // Detect specific project types with intelligent inference
      let projectType = '';
      let needsClarification = false;
      let confidence = 0.7;
      let features: string[] = [];
      let techStack: string[] = [];
      let clarificationQuestions: string[] = [];

      // WEBSITE (including business context)
      if (lowerMessage.includes('website') || lowerMessage.includes('web site') || lowerMessage.includes('portfolio') || lowerMessage.includes('landing page')) {
        projectType = 'portfolio website';
        needsClarification = false;
        confidence = 0.85;
        features = ['homepage', 'about section', 'contact form', 'responsive design'];
        techStack = ['HTML', 'CSS', 'JavaScript', 'Responsive Design'];
      }
      // BUSINESS/SMALL BUSINESS → Business Website
      else if (lowerMessage.includes('business') || lowerMessage.includes('company') || lowerMessage.includes('restaurant') || lowerMessage.includes('shop')) {
        const businessType = lowerMessage.includes('restaurant') ? 'restaurant' : 
                           lowerMessage.includes('shop') ? 'shop' : 'business';
        projectType = `${businessType} website`;
        needsClarification = false;
        confidence = 0.8;
        features = ['homepage', 'services/menu', 'about section', 'contact form', 'location/hours', 'responsive design'];
        techStack = ['HTML', 'CSS', 'JavaScript', 'Responsive Design'];
      }
      // APPOINTMENT/BOOKING → Appointment System
      else if (lowerMessage.includes('appointment') || lowerMessage.includes('booking') || lowerMessage.includes('reservation') || lowerMessage.includes('schedule')) {
        projectType = 'appointment booking system';
        needsClarification = false;
        confidence = 0.85;
        features = ['appointment scheduling', 'calendar view', 'email/SMS reminders', 'customer management', 'notification settings'];
        techStack = ['React', 'TypeScript', 'Node.js', 'Calendar API', 'Email/SMS service', 'PostgreSQL'];
      }
      // REMINDER/NOTIFICATION → Reminder System
      else if (lowerMessage.includes('remind') || lowerMessage.includes('forget') || lowerMessage.includes('notification')) {
        projectType = 'automated reminder system';
        needsClarification = false;
        confidence = 0.8;
        features = ['reminder scheduling', 'email/SMS notifications', 'user management', 'customizable messages'];
        techStack = ['Node.js', 'TypeScript', 'Email/SMS API', 'PostgreSQL'];
      }
      // BUTTON/INTERACTIVE ELEMENT → Interactive Web Page
      else if (lowerMessage.includes('button') || (lowerMessage.includes('click') && lowerMessage.includes('play'))) {
        projectType = 'interactive web page';
        needsClarification = false;
        confidence = 0.85;
        features = ['interactive button', 'audio/video playback', 'visual effects', 'responsive design'];
        techStack = ['HTML', 'CSS', 'JavaScript', 'Web Audio API'];
      }
      // FITNESS/WORKOUT → Fitness Tracking App
      else if (lowerMessage.includes('workout') || lowerMessage.includes('fitness') || lowerMessage.includes('exercise')) {
        projectType = 'fitness tracking app';
        needsClarification = false;
        confidence = 0.85;
        features = ['log workouts', 'track progress', 'exercise library', 'progress charts', 'workout history'];
        techStack = ['React', 'TypeScript', 'Chart.js', 'Local Storage or Firebase'];
      }
      // WEB APP
      else if (lowerMessage.includes('web app') || lowerMessage.includes('webapp')) {
        projectType = 'web application';
        needsClarification = false;
        confidence = 0.8;
        features = ['user interface', 'data management', 'responsive design'];
        techStack = ['React', 'TypeScript', 'Node.js', 'REST API'];
      }
      // CALCULATOR
      else if (lowerMessage.includes('calculator')) {
        projectType = 'calculator app';
        needsClarification = false;
        confidence = 0.95;
        features = ['basic operations', 'clear function', 'decimal support'];
        techStack = ['HTML', 'CSS', 'JavaScript'];
      }
      // DASHBOARD/ANALYTICS
      else if (lowerMessage.includes('dashboard') || lowerMessage.includes('analytics')) {
        projectType = 'analytics dashboard';
        needsClarification = false;
        confidence = 0.9;
        features = ['data visualization', 'charts', 'statistics', 'real-time updates', 'responsive layout'];
        techStack = ['React', 'TypeScript', 'Chart.js', 'WebSocket'];
      }
      // TODO/TASK APP
      else if (lowerMessage.includes('todo') || lowerMessage.includes('task')) {
        projectType = 'todo list app';
        needsClarification = false;
        confidence = 0.9;
        features = ['add tasks', 'mark complete', 'delete tasks', 'task filtering'];
        techStack = ['React', 'TypeScript', 'Local Storage'];
      }
      // CHATBOT/AI
      else if (lowerMessage.includes('chatbot') || lowerMessage.includes('chat bot') || (lowerMessage.includes('ai') && lowerMessage.includes('agent'))) {
        projectType = 'AI chatbot';
        needsClarification = false;
        confidence = 0.85;
        features = ['natural language understanding', 'conversation memory', 'response generation'];
        techStack = ['Python', 'FastAPI', 'LangChain', 'OpenAI API'];
      }
      // E-COMMERCE
      else if (lowerMessage.includes('e-commerce') || lowerMessage.includes('ecommerce') || lowerMessage.includes('store')) {
        projectType = 'e-commerce website';
        needsClarification = false;
        confidence = 0.85;
        features = ['product catalog', 'shopping cart', 'checkout', 'payment integration'];
        techStack = ['React', 'TypeScript', 'Node.js', 'Stripe', 'PostgreSQL'];
      }
      // BLOG
      else if (lowerMessage.includes('blog')) {
        projectType = 'blog website';
        needsClarification = false;
        confidence = 0.9;
        features = ['blog posts', 'categories', 'comments', 'search', 'responsive design'];
        techStack = ['React', 'TypeScript', 'Node.js', 'PostgreSQL'];
      }
      // MOBILE APP (with specific tech stack detection)
      else if (lowerMessage.includes('mobile app') || lowerMessage.includes('ios') || lowerMessage.includes('android') || lowerMessage.includes('react native') || lowerMessage.includes('expo')) {
        projectType = 'mobile application';
        needsClarification = false;
        confidence = 0.85;
        features = ['mobile UI', 'native functionality', 'offline support'];
        techStack = ['React Native', 'TypeScript', 'Expo'];
        
        // Detect Firebase
        if (lowerMessage.includes('firebase')) {
          techStack.push('Firebase');
          if (lowerMessage.includes('auth')) {
            features.push('user authentication');
            techStack.push('Firebase Authentication');
          }
        }
      }
      // API/BACKEND
      else if (lowerMessage.includes('api') || lowerMessage.includes('backend') || lowerMessage.includes('rest')) {
        projectType = 'REST API backend';
        needsClarification = false;
        confidence = 0.85;
        features = ['API endpoints', 'authentication', 'database integration'];
        techStack = ['Node.js', 'Express', 'TypeScript', 'PostgreSQL'];
      }
      // TRULY VAGUE - Only ask clarification if NO context clues
      else {
        // Last resort: try to infer from any remaining context
        if (lowerMessage.length < 20) {
          // Very short message, probably too vague
          projectType = 'web application';
          needsClarification = true;
          clarificationQuestions = [
            'What type of project would you like? (website, mobile app, dashboard, etc.)',
            'What problem should it solve or what should it do?',
            'Who will use it?',
          ];
        } else {
          // Longer message but no clear type - default to web app
          projectType = 'web application';
          needsClarification = false;
          confidence = 0.65;
          features = ['user interface', 'responsive design', 'core functionality'];
          techStack = ['HTML', 'CSS', 'JavaScript'];
        }
      }

      return {
        type: 'build',
        confidence,
        projectType,
        projectDescription: message,
        needsClarification,
        features,
        techStack,
        clarificationQuestions,
        missingInfo: needsClarification ? ['project details', 'specific requirements'] : [],
        analysisReasoning: needsClarification 
          ? 'Detected build intent but need more context to determine exact requirements' 
          : `Inferred ${projectType} from context with reasonable defaults`,
      };
    }

    return {
      type: 'chat',
      confidence: 0.5,
      analysisReasoning: 'No clear build intent detected',
    };
  }

  /**
   * Check if intent has enough context to build
   */
  canAutoBuild(intent: AIIntent): boolean {
    return (
      intent.type === 'build' &&
      intent.confidence >= 0.7 &&
      !intent.needsClarification &&
      !!intent.projectType &&
      !!intent.projectDescription
    );
  }

  /**
   * Generate clarification message for user
   */
  generateClarificationMessage(intent: AIIntent): string {
    if (!intent.needsClarification || !intent.clarificationQuestions?.length) {
      return '';
    }

    const questions = intent.clarificationQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n');

    return `I understand you want to build: **${intent.projectType || 'a project'}**

To create the best solution for you, I need some more information:

${questions}

Please provide these details, and I'll start building your project!`;
  }
}

// Export singleton
export const aiIntentAnalyzer = new AIIntentAnalyzer();
