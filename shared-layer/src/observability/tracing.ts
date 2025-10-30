/**
 * Distributed Tracing - Request tracing and span management
 * 
 * This module provides distributed tracing capabilities for tracking
 * requests across services and operations.
 */

import { z } from 'zod';

/**
 * Trace ID format (UUID v4)
 */
export const TraceIdSchema = z.string().uuid();

/**
 * Span ID format (UUID v4)
 */
export const SpanIdSchema = z.string().uuid();

/**
 * Span kind
 */
export enum SpanKind {
  /** Server-side span (handling incoming request) */
  SERVER = 'server',
  
  /** Client-side span (making outgoing request) */
  CLIENT = 'client',
  
  /** Internal operation span */
  INTERNAL = 'internal',
  
  /** Producer span (message queue) */
  PRODUCER = 'producer',
  
  /** Consumer span (message queue) */
  CONSUMER = 'consumer',
}

export const SpanKindSchema = z.nativeEnum(SpanKind);

/**
 * Span status
 */
export enum SpanStatus {
  /** Operation completed successfully */
  OK = 'ok',
  
  /** Operation failed with error */
  ERROR = 'error',
  
  /** Operation status unknown */
  UNSET = 'unset',
}

export const SpanStatusSchema = z.nativeEnum(SpanStatus);

/**
 * Span attribute (key-value metadata)
 */
export const SpanAttributeSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])
);

export type SpanAttribute = z.infer<typeof SpanAttributeSchema>;

/**
 * Span event (point-in-time occurrence within a span)
 */
export const SpanEventSchema = z.object({
  /** Event name */
  name: z.string(),
  
  /** Event timestamp */
  timestamp: z.date(),
  
  /** Event attributes */
  attributes: SpanAttributeSchema.optional(),
});

export type SpanEvent = z.infer<typeof SpanEventSchema>;

/**
 * Span link (connection to another span)
 */
export const SpanLinkSchema = z.object({
  /** Trace ID of linked span */
  traceId: TraceIdSchema,
  
  /** Span ID of linked span */
  spanId: SpanIdSchema,
  
  /** Link attributes */
  attributes: SpanAttributeSchema.optional(),
});

export type SpanLink = z.infer<typeof SpanLinkSchema>;

/**
 * Trace span
 */
export const TraceSpanSchema = z.object({
  /** Trace ID (all spans in a trace share this) */
  traceId: TraceIdSchema,
  
  /** Span ID (unique within trace) */
  spanId: SpanIdSchema,
  
  /** Parent span ID (if this is a child span) */
  parentSpanId: SpanIdSchema.optional(),
  
  /** Span name */
  name: z.string(),
  
  /** Span kind */
  kind: SpanKindSchema.default(SpanKind.INTERNAL),
  
  /** Start time */
  startTime: z.date(),
  
  /** End time */
  endTime: z.date().optional(),
  
  /** Duration in milliseconds */
  durationMs: z.number().min(0).optional(),
  
  /** Span status */
  status: SpanStatusSchema.default(SpanStatus.UNSET),
  
  /** Status message (e.g., error message) */
  statusMessage: z.string().optional(),
  
  /** Span attributes */
  attributes: SpanAttributeSchema.optional(),
  
  /** Span events */
  events: z.array(SpanEventSchema).default([]),
  
  /** Span links */
  links: z.array(SpanLinkSchema).default([]),
  
  /** Service name */
  serviceName: z.string(),
  
  /** Resource attributes (service metadata) */
  resource: SpanAttributeSchema.optional(),
});

export type TraceSpan = z.infer<typeof TraceSpanSchema>;

/**
 * Trace context (propagated across service boundaries)
 */
export const TraceContextSchema = z.object({
  /** Trace ID */
  traceId: TraceIdSchema,
  
  /** Span ID */
  spanId: SpanIdSchema,
  
  /** Trace flags (8-bit value) */
  traceFlags: z.number().int().min(0).max(255).default(1),
  
  /** Trace state (vendor-specific context) */
  traceState: z.string().optional(),
});

export type TraceContext = z.infer<typeof TraceContextSchema>;

/**
 * Trace sampler decision
 */
export enum SamplerDecision {
  /** Drop the span (do not record) */
  DROP = 'drop',
  
  /** Record the span but do not sample */
  RECORD_ONLY = 'record_only',
  
  /** Record and sample the span */
  RECORD_AND_SAMPLE = 'record_and_sample',
}

export const SamplerDecisionSchema = z.nativeEnum(SamplerDecision);

/**
 * Trace sampler result
 */
export const SamplerResultSchema = z.object({
  /** Sampling decision */
  decision: SamplerDecisionSchema,
  
  /** Attributes to add to the span */
  attributes: SpanAttributeSchema.optional(),
});

export type SamplerResult = z.infer<typeof SamplerResultSchema>;

/**
 * Trace configuration
 */
export const TraceConfigSchema = z.object({
  /** Enable tracing */
  enabled: z.boolean().default(true),
  
  /** Service name */
  serviceName: z.string(),
  
  /** Sampling rate (0-1, where 1 = sample all) */
  samplingRate: z.number().min(0).max(1).default(1),
  
  /** Max span attributes */
  maxSpanAttributes: z.number().int().positive().default(128),
  
  /** Max span events */
  maxSpanEvents: z.number().int().positive().default(128),
  
  /** Max span links */
  maxSpanLinks: z.number().int().positive().default(128),
  
  /** Max attribute value length */
  maxAttributeValueLength: z.number().int().positive().default(1024),
  
  /** Export batch size */
  exportBatchSize: z.number().int().positive().default(512),
  
  /** Export timeout in milliseconds */
  exportTimeoutMs: z.number().int().positive().default(30000),
});

export type TraceConfig = z.infer<typeof TraceConfigSchema>;

/**
 * Trace exporter interface
 */
export interface TraceExporter {
  /**
   * Export spans to backend
   */
  export(spans: TraceSpan[]): Promise<void>;
  
  /**
   * Shutdown the exporter
   */
  shutdown(): Promise<void>;
}

/**
 * Tracer class for creating and managing spans
 */
export class Tracer {
  private serviceName: string;
  private activeSpans: Map<string, TraceSpan> = new Map();
  private config: TraceConfig;
  
  constructor(serviceName: string, config?: Partial<TraceConfig>) {
    this.serviceName = serviceName;
    this.config = {
      enabled: true,
      serviceName,
      samplingRate: 1,
      maxSpanAttributes: 128,
      maxSpanEvents: 128,
      maxSpanLinks: 128,
      maxAttributeValueLength: 1024,
      exportBatchSize: 512,
      exportTimeoutMs: 30000,
      ...config,
    };
  }
  
  /**
   * Start a new span
   */
  startSpan(
    name: string,
    options?: {
      kind?: SpanKind;
      parentSpanId?: string;
      attributes?: SpanAttribute;
      links?: SpanLink[];
    }
  ): string {
    if (!this.config.enabled) {
      return '';
    }
    
    const spanId = crypto.randomUUID();
    const traceId = options?.parentSpanId
      ? this.getTraceId(options.parentSpanId)
      : crypto.randomUUID();
    
    const span: TraceSpan = {
      traceId,
      spanId,
      parentSpanId: options?.parentSpanId,
      name,
      kind: options?.kind || SpanKind.INTERNAL,
      startTime: new Date(),
      status: SpanStatus.UNSET,
      attributes: options?.attributes,
      events: [],
      links: options?.links || [],
      serviceName: this.serviceName,
    };
    
    this.activeSpans.set(spanId, span);
    return spanId;
  }
  
  /**
   * End a span
   */
  endSpan(spanId: string, status?: SpanStatus, statusMessage?: string): TraceSpan | null {
    const span = this.activeSpans.get(spanId);
    if (!span) {
      return null;
    }
    
    const endTime = new Date();
    const completedSpan: TraceSpan = {
      ...span,
      endTime,
      durationMs: endTime.getTime() - span.startTime.getTime(),
      status: status || SpanStatus.OK,
      statusMessage,
    };
    
    this.activeSpans.set(spanId, completedSpan);
    return completedSpan;
  }
  
  /**
   * Add an event to a span
   */
  addEvent(spanId: string, eventName: string, attributes?: SpanAttribute): void {
    const span = this.activeSpans.get(spanId);
    if (!span) {
      return;
    }
    
    const event: SpanEvent = {
      name: eventName,
      timestamp: new Date(),
      attributes,
    };
    
    span.events.push(event);
  }
  
  /**
   * Set span attributes
   */
  setAttributes(spanId: string, attributes: SpanAttribute): void {
    const span = this.activeSpans.get(spanId);
    if (!span) {
      return;
    }
    
    span.attributes = {
      ...span.attributes,
      ...attributes,
    };
  }
  
  /**
   * Get trace ID for a span
   */
  private getTraceId(spanId: string): string {
    const span = this.activeSpans.get(spanId);
    return span?.traceId || crypto.randomUUID();
  }
  
  /**
   * Get all spans
   */
  getSpans(): TraceSpan[] {
    return Array.from(this.activeSpans.values());
  }
  
  /**
   * Clear all spans
   */
  clear(): void {
    this.activeSpans.clear();
  }
}

/**
 * Default trace configuration
 */
export const DEFAULT_TRACE_CONFIG: Partial<TraceConfig> = {
  enabled: true,
  samplingRate: 1,
  maxSpanAttributes: 128,
  maxSpanEvents: 128,
  maxSpanLinks: 128,
  maxAttributeValueLength: 1024,
  exportBatchSize: 512,
  exportTimeoutMs: 30000,
};

/**
 * Global tracer instance
 */
let globalTracer: Tracer | null = null;

/**
 * Get or create global tracer
 */
export function getTracer(serviceName?: string, config?: Partial<TraceConfig>): Tracer {
  if (!globalTracer) {
    globalTracer = new Tracer(serviceName || 'axiom-service', config);
  }
  return globalTracer;
}

/**
 * Decorator for automatic span creation
 */
export function traced(spanName?: string, kind?: SpanKind) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const name = spanName || `${target.constructor.name}.${propertyKey}`;
    
    descriptor.value = async function (...args: any[]) {
      const tracer = getTracer();
      const spanId = tracer.startSpan(name, { kind });
      
      try {
        const result = await originalMethod.apply(this, args);
        tracer.endSpan(spanId, SpanStatus.OK);
        return result;
      } catch (error) {
        tracer.endSpan(
          spanId,
          SpanStatus.ERROR,
          error instanceof Error ? error.message : String(error)
        );
        throw error;
      }
    };
    
    return descriptor;
  };
}

/**
 * Extract trace context from HTTP headers
 */
export function extractTraceContext(headers: Record<string, string>): TraceContext | null {
  const traceparent = headers['traceparent'] || headers['x-trace-id'];
  
  if (!traceparent) {
    return null;
  }
  
  // Parse W3C Trace Context format: version-traceId-spanId-flags
  const parts = traceparent.split('-');
  
  if (parts.length < 4) {
    return null;
  }
  
  return {
    traceId: parts[1],
    spanId: parts[2],
    traceFlags: parseInt(parts[3], 16),
    traceState: headers['tracestate'],
  };
}

/**
 * Inject trace context into HTTP headers
 */
export function injectTraceContext(
  headers: Record<string, string>,
  context: TraceContext
): void {
  const traceparent = `00-${context.traceId}-${context.spanId}-${context.traceFlags.toString(16).padStart(2, '0')}`;
  
  headers['traceparent'] = traceparent;
  
  if (context.traceState) {
    headers['tracestate'] = context.traceState;
  }
}
