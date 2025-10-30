/**
 * Code Graph Service
 * 
 * Builds and maintains a relationship graph of code symbols across the codebase.
 * Enables powerful queries like "find all usages", "trace dependencies", "impact analysis".
 * 
 * Architecture:
 * - Nodes: Files and Symbols (classes, functions, variables, etc.)
 * - Edges: Relationships (imports, uses, extends, implements, calls)
 * - Storage: In-memory graph with optional persistence
 * 
 * Capabilities:
 * - Build dependency graph from AST analysis
 * - Query relationships (who uses X? what does Y depend on?)
 * - Traverse graph (find all transitive dependencies)
 * - Impact analysis (what breaks if X changes?)
 * - Detect circular dependencies
 * - Find orphaned code (unused symbols)
 * 
 * @author Bonny (Axiom AI Architect)
 */

import { ASTParserService } from './astParserService';
import {
  SymbolInfo,
  FileAnalysis,
  CodebaseAnalysis,
  DependencyGraph,
  DependencyNode,
  DependencyEdge,
  ImpactAnalysis,
  SymbolSearchQuery,
  SymbolSearchResult,
} from '../types/astTypes';
import * as path from 'path';
import * as fs from 'fs/promises';

/**
 * Graph query options
 */
interface GraphQueryOptions {
  maxDepth?: number; // Maximum traversal depth
  includeFiles?: boolean; // Include file nodes in results
  includeIndirect?: boolean; // Include transitive dependencies
}

/**
 * Circular dependency information
 */
interface CircularDependency {
  cycle: string[]; // Array of node IDs forming the cycle
  files: string[]; // File paths involved
  severity: 'warning' | 'error';
}

/**
 * Code Graph Service for relationship mapping and queries
 */
export class CodeGraphService {
  private astParser: ASTParserService;
  
  // In-memory graph storage
  private nodes: Map<string, DependencyNode> = new Map();
  private edges: DependencyEdge[] = [];
  private fileAnalyses: Map<string, FileAnalysis> = new Map();
  
  // Indices for fast lookups
  private symbolIndex: Map<string, SymbolInfo> = new Map();
  private fileToSymbols: Map<string, string[]> = new Map();
  private incomingEdges: Map<string, DependencyEdge[]> = new Map();
  private outgoingEdges: Map<string, DependencyEdge[]> = new Map();

  constructor() {
    this.astParser = new ASTParserService();
  }

  /**
   * Build graph from a directory (entire codebase)
   */
  async buildGraphFromDirectory(
    dirPath: string,
    extensions: string[] = ['.ts', '.tsx', '.js', '.jsx']
  ): Promise<CodebaseAnalysis> {
    const startTime = Date.now();

    // Find all files
    const files = await this.findFiles(dirPath, extensions);

    // Parse all files
    const analyses: FileAnalysis[] = [];
    for (const file of files) {
      const result = await this.astParser.parseFile(file);
      if (result.success && result.analysis) {
        analyses.push(result.analysis);
        this.fileAnalyses.set(file, result.analysis);
      }
    }

    // Build graph from analyses
    this.buildGraph(analyses);

    // Resolve cross-file dependencies
    this.resolveDependencies();

    // Calculate aggregate metrics
    const totalFiles = analyses.length;
    const totalLines = analyses.reduce((sum, a) => sum + a.complexity.linesOfCode, 0);
    const totalComplexity = analyses.reduce((sum, a) => sum + a.complexity.cyclomatic, 0);
    const averageComplexity = totalComplexity / totalFiles;
    
    // Calculate documentation coverage
    const symbolsWithDocs = Array.from(this.symbolIndex.values()).filter(
      s => s.documentation
    ).length;
    const documentationCoverage = (symbolsWithDocs / this.symbolIndex.size) * 100;

    const codebaseAnalysis: CodebaseAnalysis = {
      projectPath: dirPath,
      files: this.fileAnalyses,
      globalSymbols: this.symbolIndex,
      dependencyGraph: {
        nodes: Array.from(this.nodes.values()),
        edges: this.edges,
      },
      totalFiles,
      totalLines,
      totalComplexity,
      averageComplexity,
      documentationCoverage,
      analyzedAt: new Date(),
      analysisTime: Date.now() - startTime,
    };

    return codebaseAnalysis;
  }

  /**
   * Build graph from a single file
   */
  async buildGraphFromFile(filePath: string): Promise<void> {
    const result = await this.astParser.parseFile(filePath);
    if (!result.success || !result.analysis) {
      throw new Error(`Failed to parse file: ${result.error}`);
    }

    this.fileAnalyses.set(filePath, result.analysis);
    this.buildGraph([result.analysis]);
  }

  /**
   * Build graph structure from file analyses
   */
  private buildGraph(analyses: FileAnalysis[]): void {
    // Clear existing graph
    this.nodes.clear();
    this.edges.clear();
    this.symbolIndex.clear();
    this.fileToSymbols.clear();
    this.incomingEdges.clear();
    this.outgoingEdges.clear();

    // Create file nodes
    for (const analysis of analyses) {
      const fileNode: DependencyNode = {
        id: `file:${analysis.filePath}`,
        type: 'file',
        label: path.basename(analysis.filePath),
        metadata: {
          filePath: analysis.filePath,
          complexity: analysis.complexity.cyclomatic,
        },
      };
      this.nodes.set(fileNode.id, fileNode);

      // Track symbols in this file
      const symbolIds: string[] = [];

      // Create symbol nodes
      for (const symbol of analysis.symbols) {
        const symbolNode: DependencyNode = {
          id: symbol.id,
          type: 'symbol',
          label: symbol.name,
          metadata: {
            filePath: analysis.filePath,
            symbolKind: symbol.kind,
            complexity: symbol.complexity,
          },
        };
        this.nodes.set(symbolNode.id, symbolNode);
        this.symbolIndex.set(symbol.id, symbol);
        symbolIds.push(symbol.id);

        // Create edge from file to symbol
        this.addEdge({
          from: fileNode.id,
          to: symbolNode.id,
          type: 'imports',
          weight: 1,
        });

        // Create edges for symbol dependencies
        for (const dep of symbol.dependencies) {
          // Dependencies are just names, we'll resolve them later
          // For now, create placeholder edges
          const depId = `symbol:${dep}`;
          this.addEdge({
            from: symbol.id,
            to: depId,
            type: 'uses',
            weight: 1,
          });
        }

        // Create edges for parent-child relationships
        if (symbol.parentSymbol) {
          this.addEdge({
            from: symbol.parentSymbol,
            to: symbol.id,
            type: 'uses',
            weight: 1,
          });
        }
      }

      this.fileToSymbols.set(analysis.filePath, symbolIds);

      // Create edges for file imports
      for (const imp of analysis.imports) {
        const targetFile = this.resolveImportPath(analysis.filePath, imp.module);
        if (targetFile) {
          this.addEdge({
            from: fileNode.id,
            to: `file:${targetFile}`,
            type: 'imports',
            weight: imp.specifiers.length,
          });
        }
      }
    }
  }

  /**
   * Resolve cross-file dependencies
   */
  private resolveDependencies(): void {
    // For each symbol, resolve its dependencies to actual symbol nodes
    for (const [symbolId, symbol] of this.symbolIndex) {
      // Remove placeholder edges
      this.edges = this.edges.filter(e => e.from !== symbolId || !e.to.startsWith('symbol:'));

      // Create real edges
      for (const depName of symbol.dependencies) {
        // Try to find the symbol in the same file first
        const sameFileSymbol = this.findSymbolInFile(symbol.location.file, depName);
        if (sameFileSymbol) {
          this.addEdge({
            from: symbolId,
            to: sameFileSymbol.id,
            type: 'uses',
            weight: 1,
          });
          continue;
        }

        // Try to find in imported files
        const fileAnalysis = this.fileAnalyses.get(symbol.location.file);
        if (fileAnalysis) {
          for (const imp of fileAnalysis.imports) {
            if (imp.specifiers.some(s => s.name === depName || s.alias === depName)) {
              const targetFile = this.resolveImportPath(symbol.location.file, imp.module);
              if (targetFile) {
                const importedSymbol = this.findSymbolInFile(targetFile, depName);
                if (importedSymbol) {
                  this.addEdge({
                    from: symbolId,
                    to: importedSymbol.id,
                    type: 'uses',
                    weight: 1,
                  });
                }
              }
            }
          }
        }
      }
    }

    // Update usage information in symbols
    for (const edge of this.edges) {
      if (edge.type === 'uses') {
        const targetSymbol = this.symbolIndex.get(edge.to);
        if (targetSymbol) {
          targetSymbol.usages.push(edge.from);
        }
      }
    }
  }

  /**
   * Add edge and update indices
   */
  private addEdge(edge: DependencyEdge): void {
    this.edges.push(edge);

    // Update incoming edges index
    if (!this.incomingEdges.has(edge.to)) {
      this.incomingEdges.set(edge.to, []);
    }
    this.incomingEdges.get(edge.to)!.push(edge);

    // Update outgoing edges index
    if (!this.outgoingEdges.has(edge.from)) {
      this.outgoingEdges.set(edge.from, []);
    }
    this.outgoingEdges.get(edge.from)!.push(edge);
  }

  /**
   * Search for symbols matching criteria
   */
  searchSymbols(query: SymbolSearchQuery): SymbolSearchResult {
    const startTime = Date.now();
    let symbols = Array.from(this.symbolIndex.values());

    // Apply filters
    if (query.name) {
      const pattern = new RegExp(query.name.replace(/\*/g, '.*'), 'i');
      symbols = symbols.filter(s => pattern.test(s.name));
    }

    if (query.kind && query.kind.length > 0) {
      symbols = symbols.filter(s => query.kind!.includes(s.kind));
    }

    if (query.type) {
      symbols = symbols.filter(s => s.type?.includes(query.type!));
    }

    if (query.returnType) {
      symbols = symbols.filter(s => s.returnType?.includes(query.returnType!));
    }

    if (query.file) {
      const pattern = new RegExp(query.file.replace(/\*/g, '.*'), 'i');
      symbols = symbols.filter(s => pattern.test(s.location.file));
    }

    if (query.exported !== undefined) {
      symbols = symbols.filter(s => s.isExported === query.exported);
    }

    if (query.visibility && query.visibility.length > 0) {
      symbols = symbols.filter(s => s.visibility && query.visibility!.includes(s.visibility));
    }

    if (query.hasDocumentation !== undefined) {
      symbols = symbols.filter(s => !!s.documentation === query.hasDocumentation);
    }

    if (query.minComplexity !== undefined) {
      symbols = symbols.filter(s => (s.complexity || 0) >= query.minComplexity!);
    }

    if (query.maxComplexity !== undefined) {
      symbols = symbols.filter(s => (s.complexity || 0) <= query.maxComplexity!);
    }

    // Pagination
    const total = symbols.length;
    const offset = query.offset || 0;
    const limit = query.limit || total;
    symbols = symbols.slice(offset, offset + limit);

    return {
      symbols,
      total,
      query,
      searchTime: Date.now() - startTime,
    };
  }

  /**
   * Find all symbols that use the given symbol
   */
  findUsages(symbolId: string, options: GraphQueryOptions = {}): SymbolInfo[] {
    const { maxDepth = 10, includeIndirect = false } = options;
    const visited = new Set<string>();
    const usages: SymbolInfo[] = [];

    const traverse = (nodeId: string, depth: number) => {
      if (depth > maxDepth || visited.has(nodeId)) {
        return;
      }
      visited.add(nodeId);

      const incomingEdges = this.incomingEdges.get(nodeId) || [];
      for (const edge of incomingEdges) {
        if (edge.type === 'uses' || edge.type === 'calls') {
          const symbol = this.symbolIndex.get(edge.from);
          if (symbol) {
            usages.push(symbol);
            if (includeIndirect) {
              traverse(edge.from, depth + 1);
            }
          }
        }
      }
    };

    traverse(symbolId, 0);
    return usages;
  }

  /**
   * Find all symbols that the given symbol depends on
   */
  findDependencies(symbolId: string, options: GraphQueryOptions = {}): SymbolInfo[] {
    const { maxDepth = 10, includeIndirect = false } = options;
    const visited = new Set<string>();
    const dependencies: SymbolInfo[] = [];

    const traverse = (nodeId: string, depth: number) => {
      if (depth > maxDepth || visited.has(nodeId)) {
        return;
      }
      visited.add(nodeId);

      const outgoingEdges = this.outgoingEdges.get(nodeId) || [];
      for (const edge of outgoingEdges) {
        if (edge.type === 'uses' || edge.type === 'calls' || edge.type === 'imports') {
          const symbol = this.symbolIndex.get(edge.to);
          if (symbol) {
            dependencies.push(symbol);
            if (includeIndirect) {
              traverse(edge.to, depth + 1);
            }
          }
        }
      }
    };

    traverse(symbolId, 0);
    return dependencies;
  }

  /**
   * Perform impact analysis - what would break if this symbol changes?
   */
  analyzeImpact(symbolId: string): ImpactAnalysis {
    const symbol = this.symbolIndex.get(symbolId);
    if (!symbol) {
      throw new Error(`Symbol not found: ${symbolId}`);
    }

    // Find direct dependents
    const directDependents = this.findUsages(symbolId, { includeIndirect: false });

    // Find indirect dependents (transitive)
    const indirectDependents = this.findUsages(symbolId, { includeIndirect: true });

    // Find affected files
    const affectedFiles = new Set<string>();
    for (const dep of [...directDependents, ...indirectDependents]) {
      affectedFiles.add(dep.location.file);
    }

    // Assess risk level
    const totalDependents = directDependents.length + indirectDependents.length;
    let riskLevel: 'low' | 'medium' | 'high' | 'critical';
    const riskFactors: string[] = [];

    if (totalDependents === 0) {
      riskLevel = 'low';
      riskFactors.push('No dependents found');
    } else if (totalDependents <= 5) {
      riskLevel = 'low';
      riskFactors.push(`Only ${totalDependents} dependents`);
    } else if (totalDependents <= 20) {
      riskLevel = 'medium';
      riskFactors.push(`${totalDependents} dependents`);
    } else if (totalDependents <= 50) {
      riskLevel = 'high';
      riskFactors.push(`${totalDependents} dependents - widely used`);
    } else {
      riskLevel = 'critical';
      riskFactors.push(`${totalDependents} dependents - critical component`);
    }

    if (symbol.isExported) {
      riskLevel = riskLevel === 'low' ? 'medium' : riskLevel;
      riskFactors.push('Public API - exported symbol');
    }

    if (affectedFiles.size > 10) {
      riskLevel = 'critical';
      riskFactors.push(`Affects ${affectedFiles.size} files across codebase`);
    }

    // Generate recommendations
    const recommendations: string[] = [];
    if (riskLevel === 'critical' || riskLevel === 'high') {
      recommendations.push('Create comprehensive tests before modifying');
      recommendations.push('Consider deprecation path for breaking changes');
      recommendations.push('Notify team of potential impact');
    }
    if (symbol.isExported) {
      recommendations.push('Maintain backward compatibility if possible');
      recommendations.push('Update documentation and changelog');
    }
    if (totalDependents > 0) {
      recommendations.push('Review all usages before making changes');
      recommendations.push('Run full test suite after modifications');
    }

    return {
      targetSymbol: symbol,
      directDependents,
      indirectDependents,
      affectedFiles: Array.from(affectedFiles),
      riskLevel,
      riskFactors,
      recommendations,
    };
  }

  /**
   * Detect circular dependencies in the codebase
   */
  detectCircularDependencies(): CircularDependency[] {
    const cycles: CircularDependency[] = [];
    const visited = new Set<string>();
    const recStack = new Set<string>();

    const detectCycle = (nodeId: string, path: string[]): void => {
      if (recStack.has(nodeId)) {
        // Found a cycle
        const cycleStart = path.indexOf(nodeId);
        const cycle = path.slice(cycleStart);
        
        // Get file paths
        const files = new Set<string>();
        for (const id of cycle) {
          const node = this.nodes.get(id);
          if (node?.metadata.filePath) {
            files.add(node.metadata.filePath);
          }
        }

        cycles.push({
          cycle,
          files: Array.from(files),
          severity: files.size > 2 ? 'error' : 'warning',
        });
        return;
      }

      if (visited.has(nodeId)) {
        return;
      }

      visited.add(nodeId);
      recStack.add(nodeId);
      path.push(nodeId);

      const outgoing = this.outgoingEdges.get(nodeId) || [];
      for (const edge of outgoing) {
        detectCycle(edge.to, [...path]);
      }

      recStack.delete(nodeId);
    };

    // Check all file nodes
    for (const [nodeId, node] of this.nodes) {
      if (node.type === 'file') {
        detectCycle(nodeId, []);
      }
    }

    return cycles;
  }

  /**
   * Find orphaned symbols (not used anywhere)
   */
  findOrphanedSymbols(): SymbolInfo[] {
    const orphans: SymbolInfo[] = [];

    for (const [symbolId, symbol] of this.symbolIndex) {
      // Skip if exported (might be used externally)
      if (symbol.isExported) {
        continue;
      }

      // Check if anyone uses this symbol
      const usages = this.incomingEdges.get(symbolId) || [];
      const hasUsages = usages.some(e => e.type === 'uses' || e.type === 'calls');

      if (!hasUsages) {
        orphans.push(symbol);
      }
    }

    return orphans;
  }

  /**
   * Get dependency graph for visualization
   */
  getDependencyGraph(): DependencyGraph {
    return {
      nodes: Array.from(this.nodes.values()),
      edges: this.edges,
    };
  }

  /**
   * Export graph to JSON
   */
  exportGraph(): string {
    return JSON.stringify(
      {
        nodes: Array.from(this.nodes.values()),
        edges: this.edges,
        symbols: Array.from(this.symbolIndex.values()),
      },
      null,
      2
    );
  }

  /**
   * Helper: Find all files in directory recursively
   */
  private async findFiles(dirPath: string, extensions: string[]): Promise<string[]> {
    const files: string[] = [];

    const traverse = async (dir: string) => {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        // Skip node_modules and hidden directories
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
          continue;
        }

        if (entry.isDirectory()) {
          await traverse(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (extensions.includes(ext)) {
            files.push(fullPath);
          }
        }
      }
    };

    await traverse(dirPath);
    return files;
  }

  /**
   * Helper: Resolve import path to absolute file path
   */
  private resolveImportPath(fromFile: string, importPath: string): string | null {
    // Skip node_modules
    if (!importPath.startsWith('.') && !importPath.startsWith('/')) {
      return null;
    }

    const fromDir = path.dirname(fromFile);
    let resolved = path.resolve(fromDir, importPath);

    // Try adding extensions
    const extensions = ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
    for (const ext of extensions) {
      const testPath = resolved + ext;
      if (this.fileAnalyses.has(testPath)) {
        return testPath;
      }
    }

    return this.fileAnalyses.has(resolved) ? resolved : null;
  }

  /**
   * Helper: Find symbol by name in a specific file
   */
  private findSymbolInFile(filePath: string, symbolName: string): SymbolInfo | null {
    const analysis = this.fileAnalyses.get(filePath);
    if (!analysis) {
      return null;
    }

    return analysis.symbols.find(s => s.name === symbolName) || null;
  }

  /**
   * Clear all graph data
   */
  clear(): void {
    this.nodes.clear();
    this.edges.clear();
    this.fileAnalyses.clear();
    this.symbolIndex.clear();
    this.fileToSymbols.clear();
    this.incomingEdges.clear();
    this.outgoingEdges.clear();
  }
}
