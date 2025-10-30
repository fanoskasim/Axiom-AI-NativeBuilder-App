/**
 * Tests for AST Parser Service
 * 
 * Comprehensive test suite covering:
 * - Symbol extraction (classes, functions, variables, interfaces, types, enums)
 * - Import/export parsing
 * - Complexity calculation
 * - Documentation extraction
 * - Dependency tracking
 * - Error handling
 */

import { ASTParserService } from '../services/astParserService';
import { SymbolKind } from '../types/astTypes';

describe('ASTParserService', () => {
  let parser: ASTParserService;

  beforeEach(() => {
    parser = new ASTParserService();
  });

  describe('parseFile', () => {
    it('should parse a simple TypeScript file', async () => {
      const content = `
/**
 * A simple greeting function
 */
export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
      `.trim();

      const result = await parser.parseFile('test.ts', content);

      expect(result.success).toBe(true);
      expect(result.analysis).toBeDefined();
      expect(result.analysis!.language).toBe('typescript');
      expect(result.analysis!.symbols.length).toBeGreaterThan(0);
    });

    it('should reject files exceeding size limit', async () => {
      const result = await parser.parseFile(
        'huge.ts',
        'x'.repeat(10 * 1024 * 1024), // 10MB
        { maxFileSize: 1024 } // 1KB limit
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('exceeds maximum');
    });
  });

  describe('Symbol Extraction', () => {
    describe('Functions', () => {
      it('should extract function symbols with parameters and return type', async () => {
        const content = `
export function add(a: number, b: number): number {
  return a + b;
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const addFn = symbols.find(s => s.name === 'add');

        expect(addFn).toBeDefined();
        expect(addFn!.kind).toBe('function');
        expect(addFn!.isExported).toBe(true);
        expect(addFn!.returnType).toBe('number');
        expect(addFn!.parameters).toHaveLength(2);
        expect(addFn!.parameters![0].name).toBe('a');
        expect(addFn!.parameters![0].type).toBe('number');
      });

      it('should detect async functions', async () => {
        const content = `
export async function fetchData(url: string): Promise<any> {
  return fetch(url);
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const fetchFn = symbols.find(s => s.name === 'fetchData');

        expect(fetchFn!.isAsync).toBe(true);
        expect(fetchFn!.returnType).toBe('Promise<any>');
      });

      it('should extract optional and default parameters', async () => {
        const content = `
function greet(name: string, age?: number, prefix = 'Mr.'): string {
  return \`\${prefix} \${name}\`;
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const greetFn = symbols.find(s => s.name === 'greet');

        expect(greetFn!.parameters).toHaveLength(3);
        expect(greetFn!.parameters![1].optional).toBe(true);
        expect(greetFn!.parameters![2].defaultValue).toBe("'Mr.'");
      });

      it('should extract rest parameters', async () => {
        const content = `
function sum(...numbers: number[]): number {
  return numbers.reduce((a, b) => a + b, 0);
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const sumFn = symbols.find(s => s.name === 'sum');

        expect(sumFn!.parameters![0].rest).toBe(true);
      });
    });

    describe('Classes', () => {
      it('should extract class symbols with methods', async () => {
        const content = `
/**
 * A user class
 */
export class User {
  private name: string;
  
  constructor(name: string) {
    this.name = name;
  }
  
  public greet(): string {
    return \`Hello, \${this.name}\`;
  }
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const userClass = symbols.find(s => s.name === 'User' && s.kind === 'class');
        const greetMethod = symbols.find(s => s.name === 'greet' && s.kind === 'method');

        expect(userClass).toBeDefined();
        expect(userClass!.isExported).toBe(true);
        expect(userClass!.documentation).toContain('user class');

        expect(greetMethod).toBeDefined();
        expect(greetMethod!.visibility).toBe('public');
        expect(greetMethod!.parentSymbol).toContain('User');
      });

      it('should detect abstract classes', async () => {
        const content = `
export abstract class Animal {
  abstract makeSound(): void;
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const animalClass = symbols.find(s => s.name === 'Animal');

        expect(animalClass!.isAbstract).toBe(true);
      });

      it('should extract class decorators', async () => {
        const content = `
@Component({
  selector: 'app-root'
})
export class AppComponent {}
        `.trim();

        const result = await parser.parseFile('test.tsx', content);
        const symbols = result.analysis!.symbols;
        const appClass = symbols.find(s => s.name === 'AppComponent');

        expect(appClass!.decorators).toBeDefined();
        expect(appClass!.decorators!.length).toBeGreaterThan(0);
      });

      it('should track method visibility', async () => {
        const content = `
class Example {
  public publicMethod() {}
  private privateMethod() {}
  protected protectedMethod() {}
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        
        const publicMethod = symbols.find(s => s.name === 'publicMethod');
        const privateMethod = symbols.find(s => s.name === 'privateMethod');
        const protectedMethod = symbols.find(s => s.name === 'protectedMethod');

        expect(publicMethod!.visibility).toBe('public');
        expect(privateMethod!.visibility).toBe('private');
        expect(protectedMethod!.visibility).toBe('protected');
      });
    });

    describe('Variables', () => {
      it('should extract const and let variables', async () => {
        const content = `
export const API_URL = 'https://api.example.com';
let count = 0;
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        
        const apiUrl = symbols.find(s => s.name === 'API_URL');
        const count = symbols.find(s => s.name === 'count');

        expect(apiUrl!.kind).toBe('constant');
        expect(apiUrl!.isExported).toBe(true);
        expect(count!.kind).toBe('variable');
      });

      it('should infer types from initializers', async () => {
        const content = `
const str = 'hello';
const num = 42;
const bool = true;
const arr = [1, 2, 3];
const obj = { key: 'value' };
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;

        expect(symbols.find(s => s.name === 'str')!.type).toBe('string');
        expect(symbols.find(s => s.name === 'num')!.type).toBe('number');
        expect(symbols.find(s => s.name === 'bool')!.type).toBe('boolean');
        expect(symbols.find(s => s.name === 'arr')!.type).toBe('any[]');
        expect(symbols.find(s => s.name === 'obj')!.type).toBe('object');
      });
    });

    describe('Interfaces and Types', () => {
      it('should extract interface definitions', async () => {
        const content = `
/**
 * User interface
 */
export interface User {
  id: number;
  name: string;
  email: string;
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const userInterface = symbols.find(s => s.name === 'User' && s.kind === 'interface');

        expect(userInterface).toBeDefined();
        expect(userInterface!.isExported).toBe(true);
        expect(userInterface!.documentation).toContain('User interface');
      });

      it('should extract type aliases', async () => {
        const content = `
export type Status = 'pending' | 'success' | 'error';
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const statusType = symbols.find(s => s.name === 'Status');

        expect(statusType!.kind).toBe('type');
        expect(statusType!.type).toContain('pending');
      });
    });

    describe('Enums', () => {
      it('should extract enum definitions', async () => {
        const content = `
export enum Color {
  Red = 'RED',
  Green = 'GREEN',
  Blue = 'BLUE'
}
        `.trim();

        const result = await parser.parseFile('test.ts', content);
        const symbols = result.analysis!.symbols;
        const colorEnum = symbols.find(s => s.name === 'Color');

        expect(colorEnum!.kind).toBe('enum');
        expect(colorEnum!.isExported).toBe(true);
      });
    });
  });

  describe('Imports and Exports', () => {
    it('should extract named imports', async () => {
      const content = `
import { useState, useEffect } from 'react';
import { Button } from '@/components/Button';
      `.trim();

      const result = await parser.parseFile('test.tsx', content);
      const imports = result.analysis!.imports;

      expect(imports).toHaveLength(2);
      
      const reactImport = imports.find(i => i.module === 'react');
      expect(reactImport!.specifiers).toHaveLength(2);
      expect(reactImport!.specifiers[0].name).toBe('useState');
    });

    it('should extract default imports', async () => {
      const content = `
import React from 'react';
      `.trim();

      const result = await parser.parseFile('test.tsx', content);
      const imports = result.analysis!.imports;
      
      const reactImport = imports[0];
      expect(reactImport.specifiers[0].isDefault).toBe(true);
      expect(reactImport.specifiers[0].name).toBe('React');
    });

    it('should extract namespace imports', async () => {
      const content = `
import * as fs from 'fs';
      `.trim();

      const result = await parser.parseFile('test.ts', content);
      const imports = result.analysis!.imports;
      
      expect(imports[0].specifiers[0].isNamespace).toBe(true);
      expect(imports[0].specifiers[0].name).toBe('fs');
    });

    it('should detect type-only imports', async () => {
      const content = `
import type { User } from './types';
      `.trim();

      const result = await parser.parseFile('test.ts', content);
      const imports = result.analysis!.imports;
      
      expect(imports[0].isTypeOnly).toBe(true);
    });

    it('should extract aliased imports', async () => {
      const content = `
import { useState as useStateHook } from 'react';
      `.trim();

      const result = await parser.parseFile('test.tsx', content);
      const imports = result.analysis!.imports;
      
      expect(imports[0].specifiers[0].name).toBe('useStateHook');
      expect(imports[0].specifiers[0].alias).toBe('useState');
    });

    it('should extract named exports', async () => {
      const content = `
export const API_KEY = 'key';
export function fetchData() {}
export { User, Post };
      `.trim();

      const result = await parser.parseFile('test.ts', content);
      const exports = result.analysis!.exports;

      expect(exports.length).toBeGreaterThan(0);
      expect(exports.some(e => e.name === 'API_KEY')).toBe(true);
    });

    it('should detect default exports', async () => {
      const content = `
export default class App {}
      `.trim();

      const result = await parser.parseFile('test.tsx', content);
      const exports = result.analysis!.exports;
      
      const defaultExport = exports.find(e => e.type === 'default');
      expect(defaultExport).toBeDefined();
    });

    it('should detect re-exports', async () => {
      const content = `
export { User, Post } from './types';
      `.trim();

      const result = await parser.parseFile('test.ts', content);
      const exports = result.analysis!.exports;
      
      expect(exports[0].isReExport).toBe(true);
      expect(exports[0].fromModule).toBe('./types');
    });
  });

  describe('Complexity Calculation', () => {
    it('should calculate cyclomatic complexity for functions', async () => {
      const content = `
function complexFunction(x: number): string {
  if (x > 10) {
    if (x > 20) {
      return 'high';
    }
    return 'medium';
  } else if (x > 5) {
    return 'low';
  }
  return 'very low';
}
      `.trim();

      const result = await parser.parseFile('test.ts', content, {
        calculateComplexity: true,
      });

      const symbols = result.analysis!.symbols;
      const fn = symbols.find(s => s.name === 'complexFunction');

      expect(fn!.complexity).toBeGreaterThan(1);
      // This function has: base(1) + if(1) + if(1) + else if(1) = 4
      expect(fn!.complexity).toBe(4);
    });

    it('should calculate file-level complexity metrics', async () => {
      const content = `
// Comment line
function a() {
  if (true) {
    for (let i = 0; i < 10; i++) {
      console.log(i);
    }
  }
}

function b() {}
      `.trim();

      const result = await parser.parseFile('test.ts', content, {
        calculateComplexity: true,
      });

      const complexity = result.analysis!.complexity;

      expect(complexity.cyclomatic).toBeGreaterThan(1);
      expect(complexity.linesOfCode).toBeGreaterThan(0);
      expect(complexity.commentLines).toBeGreaterThan(0);
      expect(complexity.maintainabilityIndex).toBeGreaterThan(0);
      expect(complexity.maintainabilityIndex).toBeLessThanOrEqual(100);
    });

    it('should handle logical operators in complexity', async () => {
      const content = `
function check(a: boolean, b: boolean, c: boolean): boolean {
  return a && b || c;
}
      `.trim();

      const result = await parser.parseFile('test.ts', content, {
        calculateComplexity: true,
      });

      const symbols = result.analysis!.symbols;
      const fn = symbols.find(s => s.name === 'check');

      // Base(1) + &&(1) + ||(1) = 3
      expect(fn!.complexity).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Documentation Extraction', () => {
    it('should extract JSDoc comments', async () => {
      const content = `
/**
 * Calculates the sum of two numbers
 * @param a First number
 * @param b Second number
 * @returns The sum
 */
function add(a: number, b: number): number {
  return a + b;
}
      `.trim();

      const result = await parser.parseFile('test.ts', content, {
        extractDocumentation: true,
      });

      const symbols = result.analysis!.symbols;
      const addFn = symbols.find(s => s.name === 'add');

      expect(addFn!.documentation).toBeDefined();
      expect(addFn!.documentation).toContain('sum of two numbers');
    });
  });

  describe('Source Code Inclusion', () => {
    it('should include source code when requested', async () => {
      const content = `
function greet() {
  return 'Hello';
}
      `.trim();

      const result = await parser.parseFile('test.ts', content, {
        includeSourceCode: true,
      });

      const symbols = result.analysis!.symbols;
      const greetFn = symbols.find(s => s.name === 'greet');

      expect(greetFn!.sourceCode).toBeDefined();
      expect(greetFn!.sourceCode).toContain('greet');
      expect(greetFn!.sourceCode).toContain('Hello');
    });

    it('should not include source code by default', async () => {
      const content = `
function greet() {
  return 'Hello';
}
      `.trim();

      const result = await parser.parseFile('test.ts', content);

      const symbols = result.analysis!.symbols;
      const greetFn = symbols.find(s => s.name === 'greet');

      expect(greetFn!.sourceCode).toBeUndefined();
    });
  });

  describe('Dependency Tracking', () => {
    it('should extract dependencies from module imports', async () => {
      const content = `
import { Button } from './components/Button';
import { useState } from 'react';

function App() {
  const [count, setCount] = useState(0);
  return <Button />;
}
      `.trim();

      const result = await parser.parseFile('test.tsx', content);
      const dependencies = result.analysis!.dependencies;

      expect(dependencies).toContain('./components/Button');
      expect(dependencies).toContain('react');
    });
  });

  describe('Language Detection', () => {
    it('should detect TypeScript files', async () => {
      const result = await parser.parseFile('test.ts', 'const x = 1;');
      expect(result.analysis!.language).toBe('typescript');
    });

    it('should detect TSX files', async () => {
      const result = await parser.parseFile('test.tsx', 'const x = <div />;');
      expect(result.analysis!.language).toBe('tsx');
    });

    it('should detect JavaScript files', async () => {
      const result = await parser.parseFile('test.js', 'const x = 1;');
      expect(result.analysis!.language).toBe('javascript');
    });

    it('should detect JSX files', async () => {
      const result = await parser.parseFile('test.jsx', 'const x = <div />;');
      expect(result.analysis!.language).toBe('jsx');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid syntax gracefully', async () => {
      const content = `
function broken() {
  // Missing closing brace
      `.trim();

      const result = await parser.parseFile('test.ts', content);

      // TypeScript's parser is forgiving, so this might still succeed
      // but we should check that it doesn't crash
      expect(result).toBeDefined();
    });
  });

  describe('Performance', () => {
    it('should parse files quickly', async () => {
      const content = `
export class LargeClass {
  method1() {}
  method2() {}
  method3() {}
  method4() {}
  method5() {}
  method6() {}
  method7() {}
  method8() {}
  method9() {}
  method10() {}
}
      `.trim();

      const result = await parser.parseFile('test.ts', content);

      expect(result.processingTime).toBeLessThan(1000); // Should be < 1 second
    });
  });
});
