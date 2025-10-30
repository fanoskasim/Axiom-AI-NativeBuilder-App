/**
 * Marketplace Types - Type definitions for template and extension marketplace
 * 
 * This module contains types for project templates, extensions,
 * and marketplace operations.
 */

import { z } from 'zod';

/**
 * Template category
 */
export enum TemplateCategory {
  WEB_APP = 'web_app',
  API = 'api',
  MOBILE_APP = 'mobile_app',
  CLI_TOOL = 'cli_tool',
  LIBRARY = 'library',
  MICROSERVICE = 'microservice',
  FULL_STACK = 'full_stack',
  STARTER = 'starter',
  BOILERPLATE = 'boilerplate',
}

export const TemplateCategorySchema = z.nativeEnum(TemplateCategory);

/**
 * Template technology
 */
export enum TemplateTechnology {
  REACT = 'react',
  VUE = 'vue',
  ANGULAR = 'angular',
  SVELTE = 'svelte',
  NODE = 'node',
  PYTHON = 'python',
  TYPESCRIPT = 'typescript',
  JAVASCRIPT = 'javascript',
  GO = 'go',
  RUST = 'rust',
  JAVA = 'java',
}

export const TemplateTechnologySchema = z.nativeEnum(TemplateTechnology);

/**
 * Project template
 */
export const ProjectTemplateSchema = z.object({
  /** Template ID */
  id: z.string().uuid(),
  
  /** Template name */
  name: z.string().min(1).max(100),
  
  /** Description */
  description: z.string(),
  
  /** Category */
  category: TemplateCategorySchema,
  
  /** Technologies */
  technologies: z.array(TemplateTechnologySchema),
  
  /** Author */
  author: z.object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().email().optional(),
  }),
  
  /** Version */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  
  /** Repository URL */
  repositoryUrl: z.string().url(),
  
  /** Documentation URL */
  documentationUrl: z.string().url().optional(),
  
  /** Preview URL */
  previewUrl: z.string().url().optional(),
  
  /** Screenshot URLs */
  screenshots: z.array(z.string().url()).optional(),
  
  /** Tags */
  tags: z.array(z.string()),
  
  /** License */
  license: z.string().default('MIT'),
  
  /** Featured */
  featured: z.boolean().default(false),
  
  /** Rating (1-5) */
  rating: z.number().min(1).max(5).optional(),
  
  /** Download count */
  downloadCount: z.number().int().min(0).default(0),
  
  /** Usage count */
  usageCount: z.number().int().min(0).default(0),
  
  /** Published at */
  publishedAt: z.date(),
  
  /** Updated at */
  updatedAt: z.date(),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type ProjectTemplate = z.infer<typeof ProjectTemplateSchema>;

/**
 * Extension type
 */
export enum ExtensionType {
  AGENT = 'agent',
  THEME = 'theme',
  INTEGRATION = 'integration',
  TOOL = 'tool',
  LANGUAGE_SUPPORT = 'language_support',
  FORMATTER = 'formatter',
  LINTER = 'linter',
}

export const ExtensionTypeSchema = z.nativeEnum(ExtensionType);

/**
 * Extension
 */
export const ExtensionSchema = z.object({
  /** Extension ID */
  id: z.string().uuid(),
  
  /** Extension name */
  name: z.string().min(1).max(100),
  
  /** Description */
  description: z.string(),
  
  /** Extension type */
  type: ExtensionTypeSchema,
  
  /** Author */
  author: z.object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().email().optional(),
  }),
  
  /** Version */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  
  /** Main file (entry point) */
  main: z.string(),
  
  /** Package URL */
  packageUrl: z.string().url(),
  
  /** Repository URL */
  repositoryUrl: z.string().url().optional(),
  
  /** Documentation URL */
  documentationUrl: z.string().url().optional(),
  
  /** Icon URL */
  iconUrl: z.string().url().optional(),
  
  /** Dependencies */
  dependencies: z.record(z.string()).optional(),
  
  /** Peer dependencies */
  peerDependencies: z.record(z.string()).optional(),
  
  /** License */
  license: z.string().default('MIT'),
  
  /** Featured */
  featured: z.boolean().default(false),
  
  /** Rating (1-5) */
  rating: z.number().min(1).max(5).optional(),
  
  /** Install count */
  installCount: z.number().int().min(0).default(0),
  
  /** Published at */
  publishedAt: z.date(),
  
  /** Updated at */
  updatedAt: z.date(),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type Extension = z.infer<typeof ExtensionSchema>;

/**
 * Marketplace search query
 */
export const MarketplaceSearchQuerySchema = z.object({
  /** Search text */
  query: z.string().optional(),
  
  /** Item type */
  type: z.enum(['template', 'extension']).optional(),
  
  /** Categories (for templates) */
  categories: z.array(TemplateCategorySchema).optional(),
  
  /** Technologies (for templates) */
  technologies: z.array(TemplateTechnologySchema).optional(),
  
  /** Extension types */
  extensionTypes: z.array(ExtensionTypeSchema).optional(),
  
  /** Tags */
  tags: z.array(z.string()).optional(),
  
  /** Featured only */
  featuredOnly: z.boolean().default(false),
  
  /** Min rating */
  minRating: z.number().min(1).max(5).optional(),
  
  /** Sort by */
  sortBy: z.enum(['popularity', 'rating', 'newest', 'updated']).default('popularity'),
  
  /** Sort order */
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  
  /** Page number */
  page: z.number().int().positive().default(1),
  
  /** Page size */
  pageSize: z.number().int().positive().max(100).default(20),
});

export type MarketplaceSearchQuery = z.infer<typeof MarketplaceSearchQuerySchema>;

/**
 * Marketplace search result
 */
export const MarketplaceSearchResultSchema = z.object({
  /** Items */
  items: z.array(z.union([ProjectTemplateSchema, ExtensionSchema])),
  
  /** Total count */
  totalCount: z.number().int().min(0),
  
  /** Page */
  page: z.number().int().positive(),
  
  /** Page size */
  pageSize: z.number().int().positive(),
  
  /** Total pages */
  totalPages: z.number().int().min(0),
});

export type MarketplaceSearchResult = z.infer<typeof MarketplaceSearchResultSchema>;

/**
 * Installation status
 */
export enum InstallationStatus {
  PENDING = 'pending',
  INSTALLING = 'installing',
  INSTALLED = 'installed',
  FAILED = 'failed',
  UPDATING = 'updating',
  UNINSTALLING = 'uninstalling',
}

export const InstallationStatusSchema = z.nativeEnum(InstallationStatus);

/**
 * Installation record
 */
export const InstallationRecordSchema = z.object({
  /** Installation ID */
  id: z.string().uuid(),
  
  /** Item ID (template or extension) */
  itemId: z.string().uuid(),
  
  /** Item type */
  itemType: z.enum(['template', 'extension']),
  
  /** User ID */
  userId: z.string().uuid(),
  
  /** Project ID (if applicable) */
  projectId: z.string().uuid().optional(),
  
  /** Version installed */
  version: z.string(),
  
  /** Status */
  status: InstallationStatusSchema,
  
  /** Installed at */
  installedAt: z.date(),
  
  /** Updated at */
  updatedAt: z.date(),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type InstallationRecord = z.infer<typeof InstallationRecordSchema>;

/**
 * Review
 */
export const ReviewSchema = z.object({
  /** Review ID */
  id: z.string().uuid(),
  
  /** Item ID */
  itemId: z.string().uuid(),
  
  /** Item type */
  itemType: z.enum(['template', 'extension']),
  
  /** User ID */
  userId: z.string().uuid(),
  
  /** User name */
  userName: z.string(),
  
  /** Rating (1-5) */
  rating: z.number().int().min(1).max(5),
  
  /** Review text */
  review: z.string().optional(),
  
  /** Helpful count */
  helpfulCount: z.number().int().min(0).default(0),
  
  /** Created at */
  createdAt: z.date(),
  
  /** Updated at */
  updatedAt: z.date(),
});

export type Review = z.infer<typeof ReviewSchema>;

/**
 * Marketplace configuration
 */
export const MarketplaceConfigSchema = z.object({
  /** Enable marketplace */
  enabled: z.boolean().default(true),
  
  /** Allow user submissions */
  allowUserSubmissions: z.boolean().default(true),
  
  /** Require moderation */
  requireModeration: z.boolean().default(true),
  
  /** Max template size in bytes */
  maxTemplateSizeBytes: z.number().int().positive().default(100 * 1024 * 1024), // 100MB
  
  /** Max extension size in bytes */
  maxExtensionSizeBytes: z.number().int().positive().default(10 * 1024 * 1024), // 10MB
  
  /** Featured item rotation interval in days */
  featuredRotationDays: z.number().int().positive().default(7),
});

export type MarketplaceConfig = z.infer<typeof MarketplaceConfigSchema>;

/**
 * Default marketplace configuration
 */
export const DEFAULT_MARKETPLACE_CONFIG: MarketplaceConfig = {
  enabled: true,
  allowUserSubmissions: true,
  requireModeration: true,
  maxTemplateSizeBytes: 100 * 1024 * 1024,
  maxExtensionSizeBytes: 10 * 1024 * 1024,
  featuredRotationDays: 7,
};
