# Bonny AI Enhancement Plan
**Building the Ultimate Autonomous AI Assistant**

**Date**: 2025-10-28  
**Goal**: Implement all capabilities requested to make Bonny a professional, autonomous AI assistant that surpasses competitors  
**Approach**: Build ON existing codebase, avoid duplications, maintain clean structure

---

## Executive Summary

Based on the comprehensive codebase analysis, this plan outlines how to enhance Bonny AI to achieve all requested capabilities:

### Requested Capabilities (from User Request 5):
1. ✅ **Professional Communication** - Structured, organized, professional responses
2. ✅ **Intent Understanding** - Understand user intent and context
3. ✅ **Project Understanding** - Understand any project types, architectures, designs
4. ✅ **Project Scaffolding** - Create, delete, rename, update projects
5. ✅ **File Operations** - Create, delete, rename, update files and folders
6. ✅ **100% Codebase Understanding** - Read and fully understand codebase
7. ✅ **Autonomous Debugging** - Debug codes and projects autonomously
8. ✅ **Competitive Advantage** - Surpass Cursor, Bolt.new, Replit, etc.

### Current Status:
- ✅ **Already Built**: Intent detection, context awareness, project operations, file operations, git integration
- ⚠️ **Needs Enhancement**: Professional communication, codebase understanding, autonomous debugging
- ❌ **Missing**: Semantic code analysis, visual tools, AI code intelligence

---

## Phase 1: Foundation Cleanup (Immediate - 2 hours)

### Goal: Clean codebase and fix critical issues

#### Task 1.1: Remove Unused Components (1 hour)
**Problem**: 5-8 components exist but aren't integrated or used

**Components to Verify**:
1. `AICodeSuggestionPanel.tsx` - Check imports
2. `AIProgressIndicator.tsx` - Check imports
3. `AdaptivePanelContainer.tsx` - Check imports
4. `AdaptiveResizeHandle.tsx` - ResizeHandle used instead
5. `SplitViewEditor.tsx` - Logic in AxiomStudioFinal

**Action**:
```bash
# Search for imports
cd /home/user/axiom-monorepo/frontend
grep -r "import.*AICodeSuggestionPanel" src/
grep -r "import.*AIProgressIndicator" src/
grep -r "import.*AdaptivePanelContainer" src/
grep -r "import.*AdaptiveResizeHandle" src/
grep -r "import.*SplitViewEditor" src/

# If no imports found, remove or move to /archive/
```

**Decision Logic**:
- **No imports found** → Delete or move to `frontend/src/components/_archive/`
- **Imports found** → Keep and document integration status
- **Partial use** → Complete integration or remove

#### Task 1.2: Fix APBProgressTracker (30 minutes)
**Problem**: Incomplete initialization in APBOrchestrator.ts line 80

**Current Code** (`ai-engine/src/apb/APBOrchestrator.ts:80`):
```typescript
this.progressTracker = {} as APBProgressTracker;
```

**Fix Required**:
```typescript
this.progressTracker = new APBProgressTracker((event: APBProgressEvent) => {
  // Callback for progress events
  this.publishProgress(
    event.projectId,
    event.phase,
    event.progress,
    event.message,
    event.details
  );
});
```

**Files to Modify**:
- `/ai-engine/src/apb/APBOrchestrator.ts` (line 80)
- Verify `/ai-engine/src/apb/APBProgressTracker.ts` constructor signature

#### Task 1.3: Update Documentation (30 minutes)
**Action**:
- Update `README.md` with current features
- Document dashboard sections (AppOverview, UsersSection, SecuritySection, AppSettingsSection)
- Document Bonny branding (icon variants, naming convention)
- Add quick start guide

**Expected Outcome**: Clean codebase with zero unused code, fixed critical issues

---

## Phase 2: Professional Bonny Communication (3-4 hours)

### Goal: Make Bonny communicate professionally with structured, organized responses

#### Task 2.1: Structured Response Templates (1 hour)

**Create Response Template System**:

File: `/backend/src/services/responseFormatter.ts`
```typescript
export interface BonnyResponse {
  type: 'info' | 'success' | 'error' | 'progress' | 'question';
  title: string;
  message: string;
  sections?: Array<{
    title: string;
    content: string;
    icon?: string;
  }>;
  actions?: Array<{
    id: string;
    label: string;
    type: 'primary' | 'secondary' | 'danger';
    action: string;
  }>;
  metadata?: Record<string, any>;
}

export class ResponseFormatter {
  /**
   * Format intent detection response
   */
  static formatIntentResponse(intent: string, confidence: number): BonnyResponse {
    return {
      type: 'info',
      title: 'Understanding your request',
      message: `I detected your intent as: ${intent} (${(confidence * 100).toFixed(1)}% confidence)`,
      sections: [
        {
          title: 'What I\'ll do',
          content: this.getIntentDescription(intent),
          icon: '🎯'
        }
      ]
    };
  }

  /**
   * Format APB build progress
   */
  static formatAPBProgress(phase: string, progress: number, message: string): BonnyResponse {
    return {
      type: 'progress',
      title: `Building your project: ${phase}`,
      message: message,
      sections: [
        {
          title: 'Progress',
          content: `${progress}% complete`,
          icon: '⏳'
        },
        {
          title: 'Current Phase',
          content: this.getPhaseDescription(phase),
          icon: '🔧'
        }
      ]
    };
  }

  /**
   * Format file operation success
   */
  static formatFileOperation(operation: string, path: string): BonnyResponse {
    return {
      type: 'success',
      title: `File ${operation} successful`,
      message: `Successfully ${operation}d: ${path}`,
      sections: [
        {
          title: 'Next Steps',
          content: 'You can now view or edit this file in the editor.',
          icon: '✅'
        }
      ]
    };
  }

  /**
   * Format error with suggestions
   */
  static formatError(error: string, suggestions: string[]): BonnyResponse {
    return {
      type: 'error',
      title: 'Oops! Something went wrong',
      message: error,
      sections: [
        {
          title: 'Possible Solutions',
          content: suggestions.join('\n'),
          icon: '💡'
        }
      ],
      actions: [
        {
          id: 'retry',
          label: 'Retry',
          type: 'primary',
          action: 'retry_last_action'
        },
        {
          id: 'help',
          label: 'Get Help',
          type: 'secondary',
          action: 'open_help'
        }
      ]
    };
  }

  private static getIntentDescription(intent: string): string {
    const descriptions: Record<string, string> = {
      'create_project': 'I\'ll create a new project with your specifications using the Autonomous Project Builder.',
      'edit_file': 'I\'ll help you edit the specified file.',
      'debug_code': 'I\'ll analyze the code and help identify and fix issues.',
      'git_commit': 'I\'ll stage your changes and create a commit.',
      // ... more intents
    };
    return descriptions[intent] || 'I\'ll process your request.';
  }

  private static getPhaseDescription(phase: string): string {
    const descriptions: Record<string, string> = {
      'blueprint': 'Designing system architecture and planning features',
      'scaffolding': 'Creating project structure and configuration files',
      'implementation': 'Writing code with AI agents',
      'quality_healing': 'Running tests and security scans',
      'deployment': 'Preparing deployment configuration',
      'completion': 'Finalizing project and creating documentation'
    };
    return descriptions[phase] || phase;
  }
}
```

#### Task 2.2: Conversation Templates (1 hour)

**Create Conversation Template Engine**:

File: `/backend/src/services/conversationTemplates.ts`
```typescript
export interface ConversationContext {
  projectId?: string;
  intent?: string;
  previousMessages: number;
  userExpertise: 'beginner' | 'intermediate' | 'expert';
}

export class ConversationTemplates {
  /**
   * Generate welcome message
   */
  static getWelcome(context: ConversationContext): string {
    return `Hello! I'm Bonny, your AI development assistant. 👋

I can help you with:
• 🚀 Building complete projects autonomously
• 📝 Writing and editing code
• 🐛 Debugging and fixing issues
• 🔍 Understanding your codebase
• 📦 Managing git operations
• 🎨 Creating beautiful UIs

What would you like to build today?`;
  }

  /**
   * Generate clarification questions
   */
  static getClarification(intent: string, missingInfo: string[]): string {
    const questions = missingInfo.map(info => {
      switch (info) {
        case 'tech_stack':
          return '• What technology stack would you like to use? (e.g., React, Vue, Node.js)';
        case 'project_type':
          return '• What type of project? (e.g., web app, API, mobile app)';
        case 'features':
          return '• What key features should it have?';
        default:
          return `• ${info}?`;
      }
    });

    return `I'd love to help with that! I just need a bit more information:\n\n${questions.join('\n')}`;
  }

  /**
   * Generate progress update
   */
  static getProgressUpdate(phase: string, progress: number, details?: string): string {
    const emoji = this.getPhaseEmoji(phase);
    const message = `${emoji} **${phase}** - ${progress}% complete`;
    
    if (details) {
      return `${message}\n${details}`;
    }
    
    return message;
  }

  /**
   * Generate success message
   */
  static getSuccess(action: string, result: any): string {
    return `✅ **Success!** ${action} completed successfully.\n\n${this.formatResult(result)}`;
  }

  /**
   * Generate contextual suggestions
   */
  static getSuggestions(context: ConversationContext): string[] {
    const suggestions: string[] = [];

    if (!context.projectId) {
      suggestions.push('💡 Start a new project: "Create a todo app with React and Node.js"');
      suggestions.push('💡 Open an existing project: "Open project [name]"');
    } else {
      suggestions.push('💡 Add a feature: "Add user authentication"');
      suggestions.push('💡 Fix bugs: "Debug the login functionality"');
      suggestions.push('💡 Deploy: "Deploy to production"');
    }

    return suggestions;
  }

  private static getPhaseEmoji(phase: string): string {
    const emojis: Record<string, string> = {
      'blueprint': '📐',
      'scaffolding': '🏗️',
      'implementation': '⚙️',
      'quality_healing': '🔍',
      'deployment': '🚀',
      'completion': '🎉'
    };
    return emojis[phase] || '🔄';
  }

  private static formatResult(result: any): string {
    if (typeof result === 'string') return result;
    return JSON.stringify(result, null, 2);
  }
}
```

#### Task 2.3: Integrate with Chat Service (1 hour)

**Modify AI Chat Handler**:

File: `/backend/src/services/aiChatService.ts` (or create if doesn't exist)
```typescript
import { aiIntentAnalyzer } from './aiIntentAnalyzer';
import { ResponseFormatter } from './responseFormatter';
import { ConversationTemplates } from './conversationTemplates';

export class AIChatService {
  async processMessage(userId: string, projectId: string | null, message: string) {
    // Step 1: Detect intent
    const intent = await aiIntentAnalyzer.analyzeIntent(message, projectId);
    
    // Step 2: Check if clarification needed
    if (intent.needsClarification) {
      const clarification = ConversationTemplates.getClarification(
        intent.type,
        intent.missingInfo
      );
      return {
        type: 'question',
        content: clarification
      };
    }

    // Step 3: Format intent response
    const intentResponse = ResponseFormatter.formatIntentResponse(
      intent.type,
      intent.confidence
    );

    // Step 4: Execute action based on intent
    const result = await this.executeIntent(intent, projectId);

    // Step 5: Format success response
    const successResponse = ConversationTemplates.getSuccess(
      intent.type,
      result
    );

    // Step 6: Add contextual suggestions
    const suggestions = ConversationTemplates.getSuggestions({
      projectId,
      intent: intent.type,
      previousMessages: 0,
      userExpertise: 'intermediate'
    });

    return {
      type: 'success',
      content: successResponse,
      suggestions,
      metadata: { intent: intent.type, result }
    };
  }

  private async executeIntent(intent: any, projectId: string | null) {
    // Route to appropriate service
    switch (intent.type) {
      case 'create_project':
        return await this.handleCreateProject(intent);
      case 'edit_file':
        return await this.handleEditFile(intent, projectId);
      case 'debug_code':
        return await this.handleDebug(intent, projectId);
      // ... more intent handlers
      default:
        throw new Error(`Unknown intent: ${intent.type}`);
    }
  }

  // ... intent handlers
}
```

#### Task 2.4: Frontend Integration (1 hour)

**Update ChatPanel to use structured responses**:

File: `/frontend/src/components/studio/ChatPanel.tsx`
```typescript
// Add response rendering
const renderStructuredResponse = (message: ChatMessage) => {
  if (!message.metadata?.structured) {
    return <p className="text-sm text-gray-300">{message.content}</p>;
  }

  const response = message.metadata.structured as BonnyResponse;

  return (
    <div className="space-y-3">
      {/* Title */}
      <div className="flex items-center gap-2">
        <span className={`text-xs px-2 py-1 rounded ${getTypeBadgeColor(response.type)}`}>
          {response.type.toUpperCase()}
        </span>
        <h4 className="font-semibold text-gray-200">{response.title}</h4>
      </div>

      {/* Message */}
      <p className="text-sm text-gray-300">{response.message}</p>

      {/* Sections */}
      {response.sections && (
        <div className="space-y-2 mt-3">
          {response.sections.map((section, idx) => (
            <div key={idx} className="bg-gray-800/50 rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                {section.icon && <span>{section.icon}</span>}
                <h5 className="font-medium text-sm text-gray-200">{section.title}</h5>
              </div>
              <p className="text-xs text-gray-400 whitespace-pre-wrap">{section.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      {response.actions && (
        <div className="flex gap-2 mt-3">
          {response.actions.map(action => (
            <button
              key={action.id}
              onClick={() => handleAction(action.action)}
              className={`px-3 py-1 text-xs rounded ${getActionButtonStyle(action.type)}`}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
```

**Expected Outcome**: Professional, structured, organized Bonny responses

---

## Phase 3: Codebase Understanding (6-8 hours)

### Goal: Enable Bonny to 100% understand any codebase

#### Task 3.1: AST Parsing Service (2-3 hours)

**Create AST Parser for TypeScript/JavaScript**:

File: `/ai-engine/src/services/astParserService.ts`
```typescript
import * as ts from 'typescript';
import { logger } from '@axiom/shared-layer';

export interface SymbolInfo {
  name: string;
  kind: string; // 'class' | 'function' | 'variable' | 'interface' | 'type'
  location: {
    file: string;
    line: number;
    column: number;
  };
  signature?: string;
  documentation?: string;
  dependencies: string[];
  exports: boolean;
}

export interface FileAnalysis {
  filePath: string;
  language: string;
  symbols: SymbolInfo[];
  imports: Array<{
    module: string;
    specifiers: string[];
  }>;
  exports: Array<{
    name: string;
    type: string;
  }>;
  complexity: number;
  loc: number; // lines of code
}

export class ASTParserService {
  /**
   * Parse TypeScript/JavaScript file into AST
   */
  async parseFile(filePath: string, content: string): Promise<FileAnalysis> {
    const sourceFile = ts.createSourceFile(
      filePath,
      content,
      ts.ScriptTarget.Latest,
      true
    );

    const symbols: SymbolInfo[] = [];
    const imports: FileAnalysis['imports'] = [];
    const exports: FileAnalysis['exports'] = [];
    let complexity = 0;

    // Walk AST tree
    const visit = (node: ts.Node) => {
      // Extract symbols
      if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) {
        symbols.push(this.extractFunctionSymbol(node, sourceFile));
        complexity += this.calculateComplexity(node);
      } else if (ts.isClassDeclaration(node)) {
        symbols.push(this.extractClassSymbol(node, sourceFile));
      } else if (ts.isVariableDeclaration(node)) {
        symbols.push(this.extractVariableSymbol(node, sourceFile));
      } else if (ts.isInterfaceDeclaration(node)) {
        symbols.push(this.extractInterfaceSymbol(node, sourceFile));
      }

      // Extract imports
      if (ts.isImportDeclaration(node)) {
        imports.push(this.extractImport(node));
      }

      // Extract exports
      if (ts.isExportDeclaration(node) || ts.isExportAssignment(node)) {
        exports.push(this.extractExport(node));
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);

    return {
      filePath,
      language: 'typescript',
      symbols,
      imports,
      exports,
      complexity,
      loc: content.split('\n').length
    };
  }

  private extractFunctionSymbol(node: ts.FunctionLikeDeclaration, sourceFile: ts.SourceFile): SymbolInfo {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    const name = node.name?.getText(sourceFile) || 'anonymous';
    const signature = node.getText(sourceFile).split('{')[0].trim();

    return {
      name,
      kind: 'function',
      location: {
        file: sourceFile.fileName,
        line: line + 1,
        column: character + 1
      },
      signature,
      documentation: this.extractJSDoc(node),
      dependencies: this.extractDependencies(node, sourceFile),
      exports: this.hasExportModifier(node)
    };
  }

  private extractClassSymbol(node: ts.ClassDeclaration, sourceFile: ts.SourceFile): SymbolInfo {
    // Similar extraction logic
    // ...
  }

  private extractDependencies(node: ts.Node, sourceFile: ts.SourceFile): string[] {
    const dependencies: Set<string> = new Set();

    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n)) {
        dependencies.add(n.text);
      }
      ts.forEachChild(n, visit);
    };

    visit(node);

    return Array.from(dependencies);
  }

  private calculateComplexity(node: ts.Node): number {
    // Cyclomatic complexity calculation
    let complexity = 1;

    const visit = (n: ts.Node) => {
      if (
        ts.isIfStatement(n) ||
        ts.isConditionalExpression(n) ||
        ts.isWhileStatement(n) ||
        ts.isForStatement(n) ||
        ts.isCaseClause(n)
      ) {
        complexity++;
      }
      ts.forEachChild(n, visit);
    };

    visit(node);

    return complexity;
  }

  private extractJSDoc(node: ts.Node): string | undefined {
    const jsDoc = (node as any).jsDoc;
    if (jsDoc && jsDoc.length > 0) {
      return jsDoc[0].comment;
    }
    return undefined;
  }

  private hasExportModifier(node: ts.Node): boolean {
    return node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) || false;
  }

  // ... more extraction methods
}
```

#### Task 3.2: Code Graph Database (2-3 hours)

**Create Code Relationship Graph**:

File: `/ai-engine/src/services/codeGraphService.ts`
```typescript
import { PrismaClient } from '@prisma/client';
import { ASTParserService, FileAnalysis } from './astParserService';
import { logger } from '@axiom/shared-layer';

export interface CodeNode {
  id: string;
  projectId: string;
  type: 'file' | 'class' | 'function' | 'variable' | 'interface';
  name: string;
  path: string;
  signature?: string;
  documentation?: string;
  metadata: Record<string, any>;
}

export interface CodeEdge {
  id: string;
  sourceId: string;
  targetId: string;
  type: 'imports' | 'calls' | 'extends' | 'implements' | 'uses';
  metadata?: Record<string, any>;
}

export class CodeGraphService {
  private prisma: PrismaClient;
  private astParser: ASTParserService;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.astParser = new ASTParserService();
  }

  /**
   * Build code graph for entire project
   */
  async buildProjectGraph(projectId: string): Promise<void> {
    logger.info('[CodeGraph] Building code graph', { projectId });

    // Get all project files
    const files = await this.prisma.projectFile.findMany({
      where: { projectId },
      select: { id: true, path: true, content: true, language: true }
    });

    logger.info('[CodeGraph] Found files', { count: files.length });

    // Parse each file
    for (const file of files) {
      if (this.isParseableLanguage(file.language)) {
        try {
          const analysis = await this.astParser.parseFile(file.path, file.content);
          await this.storeFileAnalysis(projectId, file.id, analysis);
        } catch (error: any) {
          logger.warn('[CodeGraph] Failed to parse file', {
            projectId,
            path: file.path,
            error: error.message
          });
        }
      }
    }

    // Build relationships
    await this.buildRelationships(projectId);

    logger.info('[CodeGraph] Code graph built successfully', { projectId });
  }

  /**
   * Query code graph
   */
  async queryGraph(projectId: string, query: {
    type?: string;
    name?: string;
    path?: string;
    depth?: number;
  }): Promise<{ nodes: CodeNode[], edges: CodeEdge[] }> {
    // Graph query implementation
    // Could use PostgreSQL graph queries or Neo4j for complex relationships
    // For now, use Prisma with careful querying

    const nodes = await this.prisma.codeNode.findMany({
      where: {
        projectId,
        ...(query.type && { type: query.type }),
        ...(query.name && { name: { contains: query.name } }),
        ...(query.path && { path: { contains: query.path } })
      }
    }) as CodeNode[];

    const nodeIds = nodes.map(n => n.id);

    const edges = await this.prisma.codeEdge.findMany({
      where: {
        OR: [
          { sourceId: { in: nodeIds } },
          { targetId: { in: nodeIds } }
        ]
      }
    }) as CodeEdge[];

    return { nodes, edges };
  }

  /**
   * Find usages of a symbol
   */
  async findUsages(projectId: string, symbolName: string): Promise<Array<{
    file: string;
    line: number;
    context: string;
  }>> {
    const graph = await this.queryGraph(projectId, { name: symbolName });
    
    // Find all edges pointing to this symbol
    const usages: Array<{ file: string; line: number; context: string }> = [];

    for (const edge of graph.edges) {
      if (edge.type === 'uses' || edge.type === 'calls') {
        const sourceNode = graph.nodes.find(n => n.id === edge.sourceId);
        if (sourceNode) {
          usages.push({
            file: sourceNode.path,
            line: sourceNode.metadata.location?.line || 0,
            context: sourceNode.signature || ''
          });
        }
      }
    }

    return usages;
  }

  /**
   * Find dependencies of a file
   */
  async findDependencies(projectId: string, filePath: string): Promise<string[]> {
    const graph = await this.queryGraph(projectId, { path: filePath, type: 'file' });
    
    if (graph.nodes.length === 0) {
      return [];
    }

    const fileNode = graph.nodes[0];
    const dependencies = graph.edges
      .filter(e => e.sourceId === fileNode.id && e.type === 'imports')
      .map(e => {
        const targetNode = graph.nodes.find(n => n.id === e.targetId);
        return targetNode?.path || '';
      })
      .filter(Boolean);

    return dependencies;
  }

  private async storeFileAnalysis(
    projectId: string,
    fileId: string,
    analysis: FileAnalysis
  ): Promise<void> {
    // Store nodes (file + symbols)
    const fileNode = await this.prisma.codeNode.create({
      data: {
        projectId,
        fileId,
        type: 'file',
        name: analysis.filePath.split('/').pop() || '',
        path: analysis.filePath,
        metadata: {
          language: analysis.language,
          loc: analysis.loc,
          complexity: analysis.complexity
        }
      }
    });

    // Store symbol nodes
    for (const symbol of analysis.symbols) {
      const symbolNode = await this.prisma.codeNode.create({
        data: {
          projectId,
          fileId,
          type: symbol.kind,
          name: symbol.name,
          path: `${analysis.filePath}:${symbol.location.line}`,
          signature: symbol.signature,
          documentation: symbol.documentation,
          metadata: {
            location: symbol.location,
            exports: symbol.exports
          }
        }
      });

      // Create edge: file contains symbol
      await this.prisma.codeEdge.create({
        data: {
          sourceId: fileNode.id,
          targetId: symbolNode.id,
          type: 'contains'
        }
      });
    }

    // Store import edges
    for (const imp of analysis.imports) {
      // Find target file node
      const targetFile = await this.prisma.codeNode.findFirst({
        where: {
          projectId,
          type: 'file',
          OR: [
            { path: { contains: imp.module } },
            { name: imp.module }
          ]
        }
      });

      if (targetFile) {
        await this.prisma.codeEdge.create({
          data: {
            sourceId: fileNode.id,
            targetId: targetFile.id,
            type: 'imports',
            metadata: { specifiers: imp.specifiers }
          }
        });
      }
    }
  }

  private isParseableLanguage(language: string): boolean {
    return ['typescript', 'javascript', 'tsx', 'jsx'].includes(language);
  }

  private async buildRelationships(projectId: string): Promise<void> {
    // Build function call relationships, inheritance, etc.
    // This requires more advanced analysis
    // For now, we have import relationships
  }
}
```

#### Task 3.3: Semantic Search Service (1-2 hours)

**Add Vector Embeddings for Semantic Code Search**:

File: `/ai-engine/src/services/semanticSearchService.ts`
```typescript
import { EmbeddingService } from '../memory/EmbeddingService';
import { CodeGraphService } from './codeGraphService';
import { logger } from '@axiom/shared-layer';

export class SemanticSearchService {
  private embeddingService: EmbeddingService;
  private codeGraphService: CodeGraphService;

  constructor(embeddingService: EmbeddingService, codeGraphService: CodeGraphService) {
    this.embeddingService = embeddingService;
    this.codeGraphService = codeGraphService;
  }

  /**
   * Search code semantically using natural language
   */
  async searchCode(projectId: string, query: string, options?: {
    limit?: number;
    threshold?: number;
    fileTypes?: string[];
  }): Promise<Array<{
    file: string;
    line: number;
    code: string;
    relevance: number;
    context: string;
  }>> {
    const limit = options?.limit || 10;
    const threshold = options?.threshold || 0.7;

    // Generate embedding for query
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);

    // Get all code snippets with embeddings from database
    const codeSnippets = await this.getCodeSnippetsWithEmbeddings(projectId);

    // Calculate cosine similarity
    const results = codeSnippets.map(snippet => ({
      ...snippet,
      relevance: this.cosineSimilarity(queryEmbedding, snippet.embedding)
    }))
    .filter(r => r.relevance >= threshold)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, limit);

    return results.map(r => ({
      file: r.file,
      line: r.line,
      code: r.code,
      relevance: r.relevance,
      context: r.context
    }));
  }

  /**
   * Find similar code patterns
   */
  async findSimilarCode(projectId: string, codeSnippet: string): Promise<Array<{
    file: string;
    line: number;
    code: string;
    similarity: number;
  }>> {
    return this.searchCode(projectId, codeSnippet, { threshold: 0.8 });
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magnitudeA * magnitudeB);
  }

  private async getCodeSnippetsWithEmbeddings(projectId: string) {
    // Query database for code snippets with embeddings
    // This requires storing embeddings for code blocks during graph building
    return [];
  }
}
```

#### Task 3.4: Integrate with Bonny Chat (1 hour)

**Add Codebase Understanding Commands**:

```typescript
// In aiChatService.ts

async handleCodebaseQuestion(projectId: string, question: string) {
  // Build/update code graph if not exists
  await codeGraphService.buildProjectGraph(projectId);

  // Use semantic search to find relevant code
  const relevantCode = await semanticSearchService.searchCode(projectId, question);

  // Format response with code examples
  return ResponseFormatter.formatCodebaseUnderstanding(question, relevantCode);
}
```

**Expected Outcome**: Bonny can understand 100% of codebase structure, find usages, track dependencies, search semantically

---

## Phase 4: Autonomous Debugging Enhancement (3-4 hours)

### Goal: Complete integration of autonomous debugging capabilities

#### Task 4.1: Enhance Error Pattern Matcher (1 hour)

**Expand Error Pattern Database**:

File: `/ai-engine/src/healing/ErrorPatternMatcher.ts` (enhance existing)
```typescript
// Add more error patterns
const ERROR_PATTERNS = [
  // TypeScript errors
  {
    pattern: /Property '(\w+)' does not exist on type '(\w+)'/,
    category: 'type_error',
    solution: 'Add property to interface or use type assertion',
    autoFixable: true
  },
  {
    pattern: /Cannot find module '(.+)'/,
    category: 'import_error',
    solution: 'Install missing package or fix import path',
    autoFixable: true
  },
  // Runtime errors
  {
    pattern: /Cannot read property '(\w+)' of (null|undefined)/,
    category: 'null_reference',
    solution: 'Add null check or optional chaining',
    autoFixable: true
  },
  // Build errors
  {
    pattern: /Module build failed/,
    category: 'build_error',
    solution: 'Check configuration files and dependencies',
    autoFixable: false
  },
  // ... 50+ common error patterns
];
```

#### Task 4.2: Complete Healing Orchestrator Integration (2 hours)

**Integrate with APB Quality Phase**:

File: `/ai-engine/src/apb/APBOrchestrator.ts` (modify)
```typescript
// In executeQualityAndHealing method (around line 850)

// After security scan, attempt autonomous healing
if (criticalVulns.length > 0 || qaResult.failedTests?.length > 0) {
  await this.publishProgress(
    projectId,
    APBPhase.QUALITY_HEALING,
    82,
    `Autonomous healing: Fixing ${criticalVulns.length} vulnerabilities and ${qaResult.failedTests?.length || 0} failed tests...`
  );

  // Initialize healing orchestrator
  const healingOrchestrator = new HealingOrchestrator(
    this.prisma,
    this.geminiApiKey,
    this.errorRecovery
  );

  // Attempt to fix issues
  const healingResult = await healingOrchestrator.healProject({
    projectId,
    vulnerabilities: criticalVulns,
    failedTests: qaResult.failedTests || [],
    projectFiles: await this.getProjectFiles(projectId)
  });

  if (healingResult.success) {
    // Update fixed files
    await this.storeGeneratedFiles(projectId, healingResult.fixedFiles);
    
    // Re-run tests and security scan
    const verificationResult = await this.verifyFixes(projectId);
    
    await this.publishProgress(
      projectId,
      APBPhase.QUALITY_HEALING,
      84,
      `Autonomous healing complete: ${healingResult.fixedIssues.length} issues resolved`
    );
  } else {
    logger.warn('Autonomous healing partially successful', {
      projectId,
      fixedCount: healingResult.fixedIssues.length,
      remainingCount: healingResult.remainingIssues.length
    });
  }
}
```

#### Task 4.3: Add Debug Command to Chat (1 hour)

**Add Debug Intent Handler**:

```typescript
// In aiChatService.ts

async handleDebug(intent: any, projectId: string) {
  const { filePath, errorMessage } = intent.params;

  // Analyze error
  const errorAnalysis = await errorAnalyzer.analyze(errorMessage, filePath);

  // Generate fix
  const fix = await fixGenerator.generateFix(errorAnalysis);

  // Apply fix (with user confirmation)
  if (fix.autoApplicable) {
    await projectService.updateFile(projectId, filePath, fix.fixedContent);
    
    return {
      type: 'success',
      message: `Fixed ${errorAnalysis.category} error in ${filePath}`,
      diff: fix.diff
    };
  } else {
    return {
      type: 'suggestion',
      message: `Here's a suggested fix for the ${errorAnalysis.category} error:`,
      fix: fix.suggestion,
      requiresConfirmation: true
    };
  }
}
```

**Expected Outcome**: Bonny can autonomously debug and fix common errors

---

## Phase 5: Visual Tools & Intelligence (4-5 hours)

### Goal: Add visual architecture diagrams and AI code intelligence

#### Task 5.1: Architecture Diagram Generator (2 hours)

**Create Mermaid Diagram Generator**:

File: `/backend/src/services/architectureDiagramService.ts`
```typescript
export class ArchitectureDiagramService {
  async generateArchitectureDiagram(projectId: string): Promise<string> {
    const codeGraph = await codeGraphService.queryGraph(projectId, {});

    // Generate Mermaid diagram
    const diagram = this.generateMermaidDiagram(codeGraph);

    return diagram;
  }

  private generateMermaidDiagram(graph: { nodes: CodeNode[], edges: CodeEdge[] }): string {
    let mermaid = 'graph TD\n';

    // Add nodes
    for (const node of graph.nodes) {
      if (node.type === 'file') {
        mermaid += `  ${node.id}[${node.name}]\n`;
      }
    }

    // Add edges
    for (const edge of graph.edges) {
      if (edge.type === 'imports') {
        mermaid += `  ${edge.sourceId} -->|imports| ${edge.targetId}\n`;
      }
    }

    return mermaid;
  }
}
```

#### Task 5.2: AI Code Intelligence (2-3 hours)

**Add Smart Refactoring Suggestions**:

File: `/ai-engine/src/services/codeIntelligenceService.ts`
```typescript
export class CodeIntelligenceService {
  async suggestRefactorings(projectId: string, filePath: string): Promise<Array<{
    type: string;
    description: string;
    location: { line: number; column: number };
    autoApplicable: boolean;
    preview: string;
  }>> {
    // Analyze code for refactoring opportunities
    // - Long functions → Extract method
    // - Duplicate code → Extract to shared function
    // - Complex conditionals → Simplify
    // - Magic numbers → Extract constants
  }

  async generateTests(projectId: string, filePath: string): Promise<string> {
    // Generate unit tests for functions in file
  }

  async documentCode(projectId: string, filePath: string): Promise<string> {
    // Generate JSDoc/TSDoc comments
  }
}
```

**Expected Outcome**: Visual architecture diagrams, AI-powered refactoring, test generation

---

## Summary Timeline

| Phase | Time | Status |
|-------|------|--------|
| Phase 1: Foundation Cleanup | 2 hours | Ready to start |
| Phase 2: Professional Communication | 3-4 hours | Ready to start |
| Phase 3: Codebase Understanding | 6-8 hours | Dependencies ready |
| Phase 4: Autonomous Debugging | 3-4 hours | Partial code exists |
| Phase 5: Visual Tools & Intelligence | 4-5 hours | New features |
| **Total** | **18-23 hours** | **~3-4 days** |

---

## Conclusion

This enhancement plan builds directly ON the existing Axiom codebase without creating any duplications. All requested features will be implemented by:

1. ✅ **Using existing services** (intent analyzer, memory, APB)
2. ✅ **Extending what works** (chat, WebSocket, file operations)
3. ✅ **Adding missing pieces** (AST parsing, code graph, semantic search)
4. ✅ **Cleaning up** (unused components, documentation)
5. ✅ **Maintaining quality** (TypeScript, clean architecture, professional code)

After completion, Bonny will be a **world-class autonomous AI assistant** that:
- Communicates professionally with structured responses
- Understands codebases 100% through AST + semantic analysis
- Scaffolds projects autonomously with APB
- Performs all file/folder operations
- Debugs code autonomously
- Provides visual architecture tools
- Surpasses competitors with unique features

**Next Step**: Get user approval to proceed with Phase 1 implementation.
