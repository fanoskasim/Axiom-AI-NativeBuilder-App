/**
 * AST Types for Code Analysis
 * 
 * Defines all interfaces for Abstract Syntax Tree parsing and code understanding.
 * Used by ASTParserService to extract symbols, dependencies, and complexity metrics.
 */

/**
 * Represents a location in source code
 */
export interface SourceLocation {
  file: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
}

/**
 * Types of symbols that can be extracted from code
 */
export type SymbolKind = 
  | 'class'
  | 'interface'
  | 'type'
  | 'function'
  | 'method'
  | 'variable'
  | 'constant'
  | 'enum'
  | 'namespace'
  | 'property'
  | 'parameter'
  | 'import'
  | 'export';

/**
 * Visibility/access modifiers for symbols
 */
export type SymbolVisibility = 'public' | 'private' | 'protected' | 'internal';

/**
 * Represents a single symbol (class, function, variable, etc.) in the code
 */
export interface SymbolInfo {
  id: string; // Unique identifier (e.g., "file:line:column:name")
  name: string;
  kind: SymbolKind;
  location: SourceLocation;
  
  // Type information
  type?: string; // Type annotation or inferred type
  signature?: string; // Full signature (for functions/methods)
  returnType?: string; // Return type for functions
  parameters?: ParameterInfo[];
  
  // Documentation
  documentation?: string; // JSDoc or comments
  decorators?: string[]; // Decorators/annotations
  
  // Relationships
  parentSymbol?: string; // ID of parent symbol (e.g., class for method)
  dependencies: string[]; // IDs of symbols this depends on
  usages: string[]; // IDs of symbols that use this
  
  // Metadata
  visibility?: SymbolVisibility;
  isExported: boolean;
  isAsync?: boolean;
  isGenerator?: boolean;
  isAbstract?: boolean;
  complexity?: number; // Cyclomatic complexity
  
  // Source code
  sourceCode?: string; // The actual source code of this symbol
}

/**
 * Parameter information for functions/methods
 */
export interface ParameterInfo {
  name: string;
  type?: string;
  optional: boolean;
  defaultValue?: string;
  rest: boolean; // Is it a rest parameter (...args)
}

/**
 * Represents an import statement
 */
export interface ImportInfo {
  module: string; // Module being imported
  specifiers: ImportSpecifier[];
  isTypeOnly: boolean;
  location: SourceLocation;
}

/**
 * Individual import specifier
 */
export interface ImportSpecifier {
  name: string; // Imported name
  alias?: string; // Alias if renamed
  isDefault: boolean;
  isNamespace: boolean; // import * as X
}

/**
 * Represents an export statement
 */
export interface ExportInfo {
  name: string;
  type: 'named' | 'default' | 'namespace';
  isReExport: boolean; // Is this re-exporting from another module?
  fromModule?: string; // If re-exporting, which module?
  location: SourceLocation;
}

/**
 * Complexity metrics for a code unit
 */
export interface ComplexityMetrics {
  cyclomatic: number; // Cyclomatic complexity (decision points + 1)
  cognitive: number; // Cognitive complexity (nested structures)
  halstead: {
    vocabulary: number; // Unique operators + operands
    length: number; // Total operators + operands
    difficulty: number;
    effort: number;
  };
  linesOfCode: number;
  logicalLinesOfCode: number; // Non-comment, non-blank lines
  commentLines: number;
  maintainabilityIndex: number; // 0-100, higher is better
}

/**
 * Complete analysis of a single file
 */
export interface FileAnalysis {
  filePath: string;
  language: 'typescript' | 'javascript' | 'tsx' | 'jsx';
  
  // Symbols extracted from the file
  symbols: SymbolInfo[];
  
  // Imports and exports
  imports: ImportInfo[];
  exports: ExportInfo[];
  
  // Metrics
  complexity: ComplexityMetrics;
  
  // Dependencies
  dependencies: string[]; // File paths this file depends on
  dependents: string[]; // File paths that depend on this file
  
  // Errors and warnings
  errors: CodeError[];
  warnings: CodeWarning[];
  
  // Metadata
  lastModified?: Date;
  size: number; // File size in bytes
  hash?: string; // Content hash for change detection
}

/**
 * Represents a code error found during parsing
 */
export interface CodeError {
  message: string;
  location: SourceLocation;
  severity: 'error';
  code?: string; // Error code (e.g., TS2304)
}

/**
 * Represents a code warning
 */
export interface CodeWarning {
  message: string;
  location: SourceLocation;
  severity: 'warning' | 'info';
  code?: string;
}

/**
 * Result of analyzing multiple files (codebase)
 */
export interface CodebaseAnalysis {
  projectPath: string;
  files: Map<string, FileAnalysis>; // Map of file path to analysis
  
  // Cross-file analysis
  globalSymbols: Map<string, SymbolInfo>; // All symbols across all files
  dependencyGraph: DependencyGraph;
  
  // Aggregate metrics
  totalFiles: number;
  totalLines: number;
  totalComplexity: number;
  averageComplexity: number;
  
  // Quality indicators
  testCoverage?: number;
  documentationCoverage: number; // % of symbols with documentation
  
  // Metadata
  analyzedAt: Date;
  analysisTime: number; // Time taken in milliseconds
}

/**
 * Dependency graph representation
 */
export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
}

/**
 * A node in the dependency graph (file or symbol)
 */
export interface DependencyNode {
  id: string;
  type: 'file' | 'symbol';
  label: string; // Display name
  metadata: {
    filePath?: string;
    symbolKind?: SymbolKind;
    complexity?: number;
  };
}

/**
 * An edge in the dependency graph (dependency relationship)
 */
export interface DependencyEdge {
  from: string; // Node ID
  to: string; // Node ID
  type: 'imports' | 'uses' | 'extends' | 'implements' | 'calls';
  weight?: number; // Strength of dependency (e.g., number of usages)
}

/**
 * Options for AST parsing
 */
export interface ParseOptions {
  // Include source code in symbol info
  includeSourceCode?: boolean;
  
  // Calculate complexity metrics
  calculateComplexity?: boolean;
  
  // Extract documentation
  extractDocumentation?: boolean;
  
  // Parse dependencies
  resolveDependencies?: boolean;
  
  // Maximum file size to parse (in bytes)
  maxFileSize?: number;
  
  // TypeScript compiler options
  compilerOptions?: {
    target?: string; // ES version
    module?: string; // Module system
    jsx?: string; // JSX mode
    strict?: boolean;
  };
}

/**
 * Result of a single parse operation
 */
export interface ParseResult {
  success: boolean;
  analysis?: FileAnalysis;
  error?: string;
  warnings?: string[];
  processingTime: number; // Milliseconds
}

/**
 * Search query for finding symbols in codebase
 */
export interface SymbolSearchQuery {
  // Text search
  name?: string; // Symbol name (supports wildcards)
  kind?: SymbolKind[];
  
  // Type search
  type?: string;
  returnType?: string;
  
  // Location search
  file?: string; // File path (supports wildcards)
  
  // Relationship search
  dependsOn?: string; // Find symbols that depend on this
  usedBy?: string; // Find symbols used by this
  
  // Metadata filters
  exported?: boolean;
  visibility?: SymbolVisibility[];
  hasDocumentation?: boolean;
  
  // Complexity filters
  minComplexity?: number;
  maxComplexity?: number;
  
  // Limit results
  limit?: number;
  offset?: number;
}

/**
 * Result of a symbol search
 */
export interface SymbolSearchResult {
  symbols: SymbolInfo[];
  total: number; // Total matches (before pagination)
  query: SymbolSearchQuery;
  searchTime: number; // Milliseconds
}

/**
 * Impact analysis result - what would break if a symbol changes
 */
export interface ImpactAnalysis {
  targetSymbol: SymbolInfo;
  
  // Direct impacts
  directDependents: SymbolInfo[]; // Symbols that directly use this
  
  // Indirect impacts (transitive dependencies)
  indirectDependents: SymbolInfo[];
  
  // Affected files
  affectedFiles: string[];
  
  // Risk assessment
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: string[]; // Reasons for the risk level
  
  // Recommendations
  recommendations: string[];
}

/**
 * Code refactoring suggestion
 */
export interface RefactoringSuggestion {
  type: 'extract_method' | 'rename' | 'move' | 'inline' | 'simplify';
  symbol: SymbolInfo;
  reason: string;
  suggestedChange: string;
  impact: 'low' | 'medium' | 'high';
  estimatedEffort: number; // Hours
}
