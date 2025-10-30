/**
 * AST Parser Service
 * 
 * Provides comprehensive code analysis through Abstract Syntax Tree parsing.
 * Extracts symbols, dependencies, complexity metrics, and enables deep codebase understanding.
 * 
 * Capabilities:
 * - Parse TypeScript/JavaScript files into structured AST
 * - Extract all symbols (classes, functions, variables, etc.)
 * - Calculate complexity metrics (cyclomatic, cognitive, Halstead)
 * - Track dependencies and usage relationships
 * - Enable semantic code search and impact analysis
 * 
 * @author Bonny (Axiom AI Architect)
 */

import * as ts from 'typescript';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';
import {
  SymbolInfo,
  SymbolKind,
  SourceLocation,
  FileAnalysis,
  ComplexityMetrics,
  ImportInfo,
  ExportInfo,
  ParseOptions,
  ParseResult,
  ParameterInfo,
  ImportSpecifier,
  CodeError,
  CodeWarning,
  SymbolVisibility,
} from '../types/astTypes';

export class ASTParserService {
  private readonly defaultOptions: Required<ParseOptions> = {
    includeSourceCode: false,
    calculateComplexity: true,
    extractDocumentation: true,
    resolveDependencies: true,
    maxFileSize: 5 * 1024 * 1024, // 5MB
    compilerOptions: {
      target: 'ES2020',
      module: 'ESNext',
      jsx: 'react',
      strict: true,
    },
  };

  /**
   * Parse a single file and extract all information
   */
  async parseFile(
    filePath: string,
    content?: string,
    options: ParseOptions = {}
  ): Promise<ParseResult> {
    const startTime = Date.now();
    const mergedOptions = { ...this.defaultOptions, ...options };

    try {
      // Read file content if not provided
      if (!content) {
        const stats = await fs.stat(filePath);
        
        // Check file size limit
        if (stats.size > mergedOptions.maxFileSize) {
          return {
            success: false,
            error: `File size (${stats.size} bytes) exceeds maximum (${mergedOptions.maxFileSize} bytes)`,
            processingTime: Date.now() - startTime,
          };
        }

        content = await fs.readFile(filePath, 'utf-8');
      }

      // Determine language
      const ext = path.extname(filePath).toLowerCase();
      const language = this.getLanguage(ext);

      // Create TypeScript source file
      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true, // setParentNodes
        this.getScriptKind(ext)
      );

      // Extract all information
      const symbols = this.extractSymbols(sourceFile, mergedOptions);
      const imports = this.extractImports(sourceFile);
      const exports = this.extractExports(sourceFile);
      const complexity = this.calculateFileComplexity(sourceFile, content);
      const errors = this.extractErrors(sourceFile);
      const warnings = this.extractWarnings(sourceFile);

      // Calculate file hash
      const hash = createHash('sha256').update(content).digest('hex');

      // Build dependencies list
      const dependencies = imports.map(imp => imp.module);

      const analysis: FileAnalysis = {
        filePath,
        language,
        symbols,
        imports,
        exports,
        complexity,
        dependencies,
        dependents: [], // Will be populated by graph analysis
        errors,
        warnings,
        size: content.length,
        hash,
        lastModified: new Date(),
      };

      return {
        success: true,
        analysis,
        processingTime: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        processingTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Extract all symbols from a source file
   */
  private extractSymbols(
    sourceFile: ts.SourceFile,
    options: Required<ParseOptions>
  ): SymbolInfo[] {
    const symbols: SymbolInfo[] = [];
    const sourceText = sourceFile.getFullText();

    const visit = (node: ts.Node, parentSymbol?: string) => {
      let symbol: SymbolInfo | null = null;

      // Extract different types of symbols
      if (ts.isClassDeclaration(node) && node.name) {
        symbol = this.extractClassSymbol(node, sourceFile, sourceText, options);
      } else if (ts.isFunctionDeclaration(node) && node.name) {
        symbol = this.extractFunctionSymbol(node, sourceFile, sourceText, options);
      } else if (ts.isVariableStatement(node)) {
        // Variable declarations can have multiple declarators
        node.declarationList.declarations.forEach(decl => {
          if (ts.isIdentifier(decl.name)) {
            const varSymbol = this.extractVariableSymbol(
              decl,
              node,
              sourceFile,
              sourceText,
              options
            );
            if (varSymbol) {
              if (parentSymbol) varSymbol.parentSymbol = parentSymbol;
              symbols.push(varSymbol);
            }
          }
        });
      } else if (ts.isInterfaceDeclaration(node) && node.name) {
        symbol = this.extractInterfaceSymbol(node, sourceFile, sourceText, options);
      } else if (ts.isTypeAliasDeclaration(node) && node.name) {
        symbol = this.extractTypeAliasSymbol(node, sourceFile, sourceText, options);
      } else if (ts.isEnumDeclaration(node) && node.name) {
        symbol = this.extractEnumSymbol(node, sourceFile, sourceText, options);
      } else if (ts.isMethodDeclaration(node) && node.name && ts.isIdentifier(node.name)) {
        symbol = this.extractMethodSymbol(node, sourceFile, sourceText, options);
      }

      if (symbol) {
        if (parentSymbol) {
          symbol.parentSymbol = parentSymbol;
        }
        symbols.push(symbol);

        // Recursively visit children with this symbol as parent
        ts.forEachChild(node, child => visit(child, symbol!.id));
      } else {
        // Continue visiting children with the same parent
        ts.forEachChild(node, child => visit(child, parentSymbol));
      }
    };

    visit(sourceFile);
    return symbols;
  }

  /**
   * Extract class symbol information
   */
  private extractClassSymbol(
    node: ts.ClassDeclaration,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo {
    const name = node.name!.text;
    const location = this.getLocation(node, sourceFile);
    const id = this.generateSymbolId(location, name);

    // Check if class is exported
    const isExported = this.isExported(node);
    
    // Check if class is abstract
    const isAbstract = node.modifiers?.some(
      mod => mod.kind === ts.SyntaxKind.AbstractKeyword
    ) ?? false;

    // Extract documentation
    const documentation = options.extractDocumentation
      ? this.extractDocumentation(node, sourceFile)
      : undefined;

    // Extract decorators
    const decorators = this.extractDecorators(node);

    // Get source code if requested
    const sourceCode = options.includeSourceCode
      ? sourceText.slice(node.pos, node.end).trim()
      : undefined;

    // Calculate complexity if requested
    const complexity = options.calculateComplexity
      ? this.calculateNodeComplexity(node)
      : undefined;

    return {
      id,
      name,
      kind: 'class',
      location,
      isExported,
      isAbstract,
      documentation,
      decorators,
      sourceCode,
      complexity,
      dependencies: this.extractNodeDependencies(node, sourceFile),
      usages: [],
      visibility: this.getVisibility(node),
    };
  }

  /**
   * Extract function symbol information
   */
  private extractFunctionSymbol(
    node: ts.FunctionDeclaration,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo {
    const name = node.name!.text;
    const location = this.getLocation(node, sourceFile);
    const id = this.generateSymbolId(location, name);

    // Extract parameters
    const parameters = node.parameters.map(param => this.extractParameter(param));

    // Extract return type
    const returnType = node.type
      ? node.type.getText(sourceFile)
      : 'any';

    // Build signature
    const signature = `function ${name}(${parameters.map(p => 
      `${p.name}${p.optional ? '?' : ''}: ${p.type || 'any'}`
    ).join(', ')}): ${returnType}`;

    // Check modifiers
    const isAsync = node.modifiers?.some(
      mod => mod.kind === ts.SyntaxKind.AsyncKeyword
    ) ?? false;

    const isExported = this.isExported(node);

    const documentation = options.extractDocumentation
      ? this.extractDocumentation(node, sourceFile)
      : undefined;

    const sourceCode = options.includeSourceCode
      ? sourceText.slice(node.pos, node.end).trim()
      : undefined;

    const complexity = options.calculateComplexity
      ? this.calculateNodeComplexity(node)
      : undefined;

    return {
      id,
      name,
      kind: 'function',
      location,
      signature,
      returnType,
      parameters,
      isExported,
      isAsync,
      documentation,
      sourceCode,
      complexity,
      dependencies: this.extractNodeDependencies(node, sourceFile),
      usages: [],
      visibility: 'public',
    };
  }

  /**
   * Extract method symbol information
   */
  private extractMethodSymbol(
    node: ts.MethodDeclaration,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo {
    const name = (node.name as ts.Identifier).text;
    const location = this.getLocation(node, sourceFile);
    const id = this.generateSymbolId(location, name);

    const parameters = node.parameters.map(param => this.extractParameter(param));
    const returnType = node.type ? node.type.getText(sourceFile) : 'any';
    
    const signature = `${name}(${parameters.map(p => 
      `${p.name}${p.optional ? '?' : ''}: ${p.type || 'any'}`
    ).join(', ')}): ${returnType}`;

    const isAsync = node.modifiers?.some(
      mod => mod.kind === ts.SyntaxKind.AsyncKeyword
    ) ?? false;

    const visibility = this.getVisibility(node);

    const documentation = options.extractDocumentation
      ? this.extractDocumentation(node, sourceFile)
      : undefined;

    const sourceCode = options.includeSourceCode
      ? sourceText.slice(node.pos, node.end).trim()
      : undefined;

    const complexity = options.calculateComplexity
      ? this.calculateNodeComplexity(node)
      : undefined;

    return {
      id,
      name,
      kind: 'method',
      location,
      signature,
      returnType,
      parameters,
      isExported: false, // Methods are not directly exported
      isAsync,
      visibility,
      documentation,
      sourceCode,
      complexity,
      dependencies: this.extractNodeDependencies(node, sourceFile),
      usages: [],
    };
  }

  /**
   * Extract variable symbol information
   */
  private extractVariableSymbol(
    declaration: ts.VariableDeclaration,
    statement: ts.VariableStatement,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo | null {
    if (!ts.isIdentifier(declaration.name)) {
      return null; // Skip destructuring patterns for now
    }

    const name = declaration.name.text;
    const location = this.getLocation(declaration, sourceFile);
    const id = this.generateSymbolId(location, name);

    // Determine if const or let/var
    const isConst = statement.declarationList.flags & ts.NodeFlags.Const;
    const kind: SymbolKind = isConst ? 'constant' : 'variable';

    // Extract type
    const type = declaration.type
      ? declaration.type.getText(sourceFile)
      : this.inferType(declaration.initializer, sourceFile);

    const isExported = this.isExported(statement);

    const documentation = options.extractDocumentation
      ? this.extractDocumentation(statement, sourceFile)
      : undefined;

    const sourceCode = options.includeSourceCode
      ? sourceText.slice(declaration.pos, declaration.end).trim()
      : undefined;

    return {
      id,
      name,
      kind,
      location,
      type,
      isExported,
      documentation,
      sourceCode,
      dependencies: declaration.initializer
        ? this.extractNodeDependencies(declaration.initializer, sourceFile)
        : [],
      usages: [],
      visibility: 'public',
    };
  }

  /**
   * Extract interface symbol information
   */
  private extractInterfaceSymbol(
    node: ts.InterfaceDeclaration,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo {
    const name = node.name.text;
    const location = this.getLocation(node, sourceFile);
    const id = this.generateSymbolId(location, name);

    const isExported = this.isExported(node);

    const documentation = options.extractDocumentation
      ? this.extractDocumentation(node, sourceFile)
      : undefined;

    const sourceCode = options.includeSourceCode
      ? sourceText.slice(node.pos, node.end).trim()
      : undefined;

    return {
      id,
      name,
      kind: 'interface',
      location,
      isExported,
      documentation,
      sourceCode,
      dependencies: this.extractNodeDependencies(node, sourceFile),
      usages: [],
      visibility: 'public',
    };
  }

  /**
   * Extract type alias symbol information
   */
  private extractTypeAliasSymbol(
    node: ts.TypeAliasDeclaration,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo {
    const name = node.name.text;
    const location = this.getLocation(node, sourceFile);
    const id = this.generateSymbolId(location, name);

    const type = node.type.getText(sourceFile);
    const isExported = this.isExported(node);

    const documentation = options.extractDocumentation
      ? this.extractDocumentation(node, sourceFile)
      : undefined;

    const sourceCode = options.includeSourceCode
      ? sourceText.slice(node.pos, node.end).trim()
      : undefined;

    return {
      id,
      name,
      kind: 'type',
      location,
      type,
      isExported,
      documentation,
      sourceCode,
      dependencies: this.extractNodeDependencies(node, sourceFile),
      usages: [],
      visibility: 'public',
    };
  }

  /**
   * Extract enum symbol information
   */
  private extractEnumSymbol(
    node: ts.EnumDeclaration,
    sourceFile: ts.SourceFile,
    sourceText: string,
    options: Required<ParseOptions>
  ): SymbolInfo {
    const name = node.name.text;
    const location = this.getLocation(node, sourceFile);
    const id = this.generateSymbolId(location, name);

    const isExported = this.isExported(node);

    const documentation = options.extractDocumentation
      ? this.extractDocumentation(node, sourceFile)
      : undefined;

    const sourceCode = options.includeSourceCode
      ? sourceText.slice(node.pos, node.end).trim()
      : undefined;

    return {
      id,
      name,
      kind: 'enum',
      location,
      isExported,
      documentation,
      sourceCode,
      dependencies: [],
      usages: [],
      visibility: 'public',
    };
  }

  /**
   * Extract parameter information from function/method parameter
   */
  private extractParameter(param: ts.ParameterDeclaration): ParameterInfo {
    const name = ts.isIdentifier(param.name) ? param.name.text : 'unknown';
    const type = param.type?.getText() || 'any';
    const optional = !!param.questionToken;
    const rest = !!param.dotDotDotToken;
    const defaultValue = param.initializer?.getText();

    return { name, type, optional, rest, defaultValue };
  }

  /**
   * Extract all import statements from a file
   */
  private extractImports(sourceFile: ts.SourceFile): ImportInfo[] {
    const imports: ImportInfo[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isImportDeclaration(node)) {
        const moduleSpecifier = (node.moduleSpecifier as ts.StringLiteral).text;
        const isTypeOnly = node.importClause?.isTypeOnly ?? false;
        const specifiers: ImportSpecifier[] = [];

        if (node.importClause) {
          // Default import
          if (node.importClause.name) {
            specifiers.push({
              name: node.importClause.name.text,
              isDefault: true,
              isNamespace: false,
            });
          }

          // Named imports
          if (node.importClause.namedBindings) {
            if (ts.isNamespaceImport(node.importClause.namedBindings)) {
              // import * as X
              specifiers.push({
                name: node.importClause.namedBindings.name.text,
                isDefault: false,
                isNamespace: true,
              });
            } else if (ts.isNamedImports(node.importClause.namedBindings)) {
              // import { X, Y as Z }
              node.importClause.namedBindings.elements.forEach(element => {
                specifiers.push({
                  name: element.name.text,
                  alias: element.propertyName?.text,
                  isDefault: false,
                  isNamespace: false,
                });
              });
            }
          }
        }

        imports.push({
          module: moduleSpecifier,
          specifiers,
          isTypeOnly,
          location: this.getLocation(node, sourceFile),
        });
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return imports;
  }

  /**
   * Extract all export statements from a file
   */
  private extractExports(sourceFile: ts.SourceFile): ExportInfo[] {
    const exports: ExportInfo[] = [];

    const visit = (node: ts.Node) => {
      // Export declarations (export { X, Y })
      if (ts.isExportDeclaration(node)) {
        const fromModule = node.moduleSpecifier
          ? (node.moduleSpecifier as ts.StringLiteral).text
          : undefined;

        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          node.exportClause.elements.forEach(element => {
            exports.push({
              name: element.name.text,
              type: 'named',
              isReExport: !!fromModule,
              fromModule,
              location: this.getLocation(element, sourceFile),
            });
          });
        }
      }

      // Check if node itself is exported
      if (this.isExported(node)) {
        const name = this.getNodeName(node);
        if (name) {
          const isDefault = this.isDefaultExport(node);
          exports.push({
            name,
            type: isDefault ? 'default' : 'named',
            isReExport: false,
            location: this.getLocation(node, sourceFile),
          });
        }
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return exports;
  }

  /**
   * Calculate complexity metrics for the entire file
   */
  private calculateFileComplexity(
    sourceFile: ts.SourceFile,
    content: string
  ): ComplexityMetrics {
    let cyclomatic = 1; // Start at 1
    let cognitive = 0;
    let nestingLevel = 0;

    // Count operators and operands for Halstead metrics
    const operators = new Set<string>();
    const operands = new Set<string>();
    let totalOperators = 0;
    let totalOperands = 0;

    // Line counting
    const lines = content.split('\n');
    const linesOfCode = lines.length;
    let commentLines = 0;
    let blankLines = 0;

    lines.forEach(line => {
      const trimmed = line.trim();
      if (trimmed === '') {
        blankLines++;
      } else if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
        commentLines++;
      }
    });

    const logicalLinesOfCode = linesOfCode - commentLines - blankLines;

    const visit = (node: ts.Node, depth: number = 0) => {
      // Cyclomatic complexity - count decision points
      if (
        ts.isIfStatement(node) ||
        ts.isConditionalExpression(node) ||
        ts.isCaseClause(node) ||
        ts.isWhileStatement(node) ||
        ts.isForStatement(node) ||
        ts.isForInStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isDoStatement(node) ||
        ts.isCatchClause(node)
      ) {
        cyclomatic++;
      }

      // Binary expressions (&&, ||)
      if (ts.isBinaryExpression(node)) {
        if (
          node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
          node.operatorToken.kind === ts.SyntaxKind.BarBarToken
        ) {
          cyclomatic++;
        }
      }

      // Cognitive complexity - weighted by nesting
      if (
        ts.isIfStatement(node) ||
        ts.isWhileStatement(node) ||
        ts.isForStatement(node) ||
        ts.isForInStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isDoStatement(node) ||
        ts.isSwitchStatement(node) ||
        ts.isCatchClause(node)
      ) {
        cognitive += 1 + depth;
      }

      // Track nesting level
      const isNestingNode =
        ts.isBlock(node) ||
        ts.isIfStatement(node) ||
        ts.isWhileStatement(node) ||
        ts.isForStatement(node) ||
        ts.isForInStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isDoStatement(node) ||
        ts.isSwitchStatement(node);

      const newDepth = isNestingNode ? depth + 1 : depth;

      ts.forEachChild(node, child => visit(child, newDepth));
    };

    visit(sourceFile);

    // Calculate Halstead metrics (simplified)
    // In a full implementation, we would count unique/total operators and operands
    const vocabulary = 50; // Placeholder
    const length = logicalLinesOfCode * 5; // Rough estimate
    const difficulty = vocabulary / 2;
    const effort = difficulty * length;

    // Maintainability Index (simplified formula)
    // MI = 171 - 5.2 * ln(HV) - 0.23 * CC - 16.2 * ln(LOC)
    // Where HV = Halstead Volume, CC = Cyclomatic Complexity, LOC = Lines of Code
    const halsteadVolume = length * Math.log2(vocabulary);
    const maintainabilityIndex = Math.max(
      0,
      Math.min(
        100,
        171 - 5.2 * Math.log(halsteadVolume) - 0.23 * cyclomatic - 16.2 * Math.log(logicalLinesOfCode)
      )
    );

    return {
      cyclomatic,
      cognitive,
      halstead: {
        vocabulary,
        length,
        difficulty,
        effort,
      },
      linesOfCode,
      logicalLinesOfCode,
      commentLines,
      maintainabilityIndex,
    };
  }

  /**
   * Calculate complexity for a specific node (function, method, class)
   */
  private calculateNodeComplexity(node: ts.Node): number {
    let complexity = 1; // Base complexity

    const visit = (n: ts.Node) => {
      if (
        ts.isIfStatement(n) ||
        ts.isConditionalExpression(n) ||
        ts.isCaseClause(n) ||
        ts.isWhileStatement(n) ||
        ts.isForStatement(n) ||
        ts.isForInStatement(n) ||
        ts.isForOfStatement(n) ||
        ts.isDoStatement(n) ||
        ts.isCatchClause(n)
      ) {
        complexity++;
      }

      if (ts.isBinaryExpression(n)) {
        if (
          n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
          n.operatorToken.kind === ts.SyntaxKind.BarBarToken
        ) {
          complexity++;
        }
      }

      ts.forEachChild(n, visit);
    };

    visit(node);
    return complexity;
  }

  /**
   * Extract dependencies (identifiers used) from a node
   */
  private extractNodeDependencies(node: ts.Node, sourceFile: ts.SourceFile): string[] {
    const dependencies = new Set<string>();

    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n)) {
        dependencies.add(n.text);
      }
      ts.forEachChild(n, visit);
    };

    visit(node);
    return Array.from(dependencies);
  }

  /**
   * Extract errors from source file
   */
  private extractErrors(sourceFile: ts.SourceFile): CodeError[] {
    // TypeScript's compiler API doesn't provide semantic errors without a full program
    // This is a placeholder for syntax errors
    return [];
  }

  /**
   * Extract warnings from source file
   */
  private extractWarnings(sourceFile: ts.SourceFile): CodeWarning[] {
    // Placeholder for warnings
    return [];
  }

  /**
   * Extract JSDoc documentation from a node
   */
  private extractDocumentation(node: ts.Node, sourceFile: ts.SourceFile): string | undefined {
    const jsDocTags = (node as any).jsDoc as ts.JSDoc[] | undefined;
    if (!jsDocTags || jsDocTags.length === 0) {
      return undefined;
    }

    return jsDocTags
      .map(jsDoc => jsDoc.comment)
      .filter(Boolean)
      .join('\n');
  }

  /**
   * Extract decorators from a node
   */
  private extractDecorators(node: ts.Node): string[] | undefined {
    const decorators = ts.canHaveDecorators(node) ? ts.getDecorators(node) : undefined;
    if (!decorators || decorators.length === 0) {
      return undefined;
    }

    return decorators.map(decorator => decorator.getText());
  }

  /**
   * Check if a node is exported
   */
  private isExported(node: ts.Node): boolean {
    const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    return (
      modifiers?.some(
        mod =>
          mod.kind === ts.SyntaxKind.ExportKeyword ||
          mod.kind === ts.SyntaxKind.DefaultKeyword
      ) ?? false
    );
  }

  /**
   * Check if a node is a default export
   */
  private isDefaultExport(node: ts.Node): boolean {
    const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    return modifiers?.some(mod => mod.kind === ts.SyntaxKind.DefaultKeyword) ?? false;
  }

  /**
   * Get visibility modifier for a node
   */
  private getVisibility(node: ts.Node): SymbolVisibility {
    const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    
    if (modifiers?.some(mod => mod.kind === ts.SyntaxKind.PrivateKeyword)) {
      return 'private';
    }
    if (modifiers?.some(mod => mod.kind === ts.SyntaxKind.ProtectedKeyword)) {
      return 'protected';
    }
    return 'public';
  }

  /**
   * Get name from a node (if it has one)
   */
  private getNodeName(node: ts.Node): string | undefined {
    if ('name' in node && node.name) {
      const name = node.name as ts.Node;
      if (ts.isIdentifier(name)) {
        return name.text;
      }
    }
    return undefined;
  }

  /**
   * Get source location for a node
   */
  private getLocation(node: ts.Node, sourceFile: ts.SourceFile): SourceLocation {
    const start = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    const end = sourceFile.getLineAndCharacterOfPosition(node.getEnd());

    return {
      file: sourceFile.fileName,
      line: start.line + 1, // Convert from 0-based to 1-based
      column: start.character + 1,
      endLine: end.line + 1,
      endColumn: end.character + 1,
    };
  }

  /**
   * Generate unique symbol ID
   */
  private generateSymbolId(location: SourceLocation, name: string): string {
    return `${location.file}:${location.line}:${location.column}:${name}`;
  }

  /**
   * Determine language from file extension
   */
  private getLanguage(ext: string): 'typescript' | 'javascript' | 'tsx' | 'jsx' {
    switch (ext) {
      case '.ts':
        return 'typescript';
      case '.tsx':
        return 'tsx';
      case '.jsx':
        return 'jsx';
      case '.js':
      default:
        return 'javascript';
    }
  }

  /**
   * Get TypeScript ScriptKind from file extension
   */
  private getScriptKind(ext: string): ts.ScriptKind {
    switch (ext) {
      case '.ts':
        return ts.ScriptKind.TS;
      case '.tsx':
        return ts.ScriptKind.TSX;
      case '.jsx':
        return ts.ScriptKind.JSX;
      case '.js':
      default:
        return ts.ScriptKind.JS;
    }
  }

  /**
   * Infer type from initializer expression (simplified)
   */
  private inferType(initializer: ts.Expression | undefined, sourceFile: ts.SourceFile): string {
    if (!initializer) {
      return 'any';
    }

    if (ts.isStringLiteral(initializer)) {
      return 'string';
    }
    if (ts.isNumericLiteral(initializer)) {
      return 'number';
    }
    if (initializer.kind === ts.SyntaxKind.TrueKeyword || initializer.kind === ts.SyntaxKind.FalseKeyword) {
      return 'boolean';
    }
    if (ts.isArrayLiteralExpression(initializer)) {
      return 'any[]';
    }
    if (ts.isObjectLiteralExpression(initializer)) {
      return 'object';
    }

    return 'any';
  }
}
