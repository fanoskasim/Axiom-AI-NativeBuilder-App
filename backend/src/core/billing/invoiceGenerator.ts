import { PrismaClient } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { createWriteStream, promises as fs } from 'fs';
import path from 'path';
import { PricingResult } from './pricingEngine';
import { AggregatedUsage } from './usageTracker';

const prisma = new PrismaClient();

export interface InvoiceData {
  invoiceNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  periodStart: Date;
  periodEnd: Date;
  pricing: PricingResult;
  usage: AggregatedUsage;
  planType: string;
  status: 'draft' | 'paid' | 'void' | 'uncollectible';
  paidAt?: Date;
}

export interface InvoiceGenerationResult {
  success: boolean;
  filePath?: string;
  publicUrl?: string;
  error?: string;
}

/**
 * InvoiceGenerator - PDF Invoice Creation
 * 
 * Generates professional PDF invoices with:
 * - Company branding (Axiom Studio logo and colors)
 * - Invoice details (number, dates, status)
 * - Customer information
 * - Itemized usage breakdown
 * - Cost calculations with tax
 * - Payment information
 * - Terms and conditions
 * 
 * Uses PDFKit for PDF generation
 */
class InvoiceGenerator {
  private readonly INVOICES_DIR = path.join(__dirname, '../../../storage/invoices');
  private readonly LOGO_PATH = path.join(__dirname, '../../../public/logo.png');

  // Axiom Studio branding colors
  private readonly COLORS = {
    primary: '#6366f1', // Indigo
    secondary: '#8b5cf6', // Purple
    accent: '#ec4899', // Pink
    text: '#1f2937', // Gray-800
    lightText: '#6b7280', // Gray-500
    border: '#e5e7eb', // Gray-200
    background: '#f9fafb', // Gray-50
  };

  constructor() {
    // Ensure invoices directory exists
    this.ensureDirectoryExists();
  }

  /**
   * Generate PDF invoice
   */
  async generateInvoice(invoiceData: InvoiceData): Promise<InvoiceGenerationResult> {
    try {
      console.log(`[InvoiceGenerator] Generating invoice: ${invoiceData.invoiceNumber}`);

      // Create filename
      const fileName = `invoice-${invoiceData.invoiceNumber}.pdf`;
      const filePath = path.join(this.INVOICES_DIR, fileName);

      // Create PDF document
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        info: {
          Title: `Invoice ${invoiceData.invoiceNumber}`,
          Author: 'Axiom Studio',
          Subject: `Invoice for ${invoiceData.userName}`,
          Creator: 'Axiom Billing System',
        },
      });

      // Pipe to file
      const stream = createWriteStream(filePath);
      doc.pipe(stream);

      // Generate invoice content
      await this.drawInvoice(doc, invoiceData);

      // Finalize PDF
      doc.end();

      // Wait for file to be written
      await new Promise((resolve, reject) => {
        stream.on('finish', resolve);
        stream.on('error', reject);
      });

      console.log(`[InvoiceGenerator] ✅ Invoice generated: ${filePath}`);

      // Update database with PDF URL
      await prisma.invoice.updateMany({
        where: { invoiceNumber: invoiceData.invoiceNumber },
        data: { pdfUrl: `/invoices/${fileName}` },
      });

      return {
        success: true,
        filePath,
        publicUrl: `/invoices/${fileName}`,
      };
    } catch (error) {
      console.error('[InvoiceGenerator] Error generating invoice:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Draw invoice content on PDF
   */
  private async drawInvoice(doc: PDFKit.PDFDocument, data: InvoiceData): Promise<void> {
    let yPosition = 50;

    // Header with logo and company info
    yPosition = this.drawHeader(doc, yPosition);

    // Invoice title and number
    yPosition = this.drawInvoiceTitle(doc, yPosition, data);

    // Customer information
    yPosition = this.drawCustomerInfo(doc, yPosition, data);

    // Invoice details (dates, status)
    yPosition = this.drawInvoiceDetails(doc, yPosition, data);

    // Usage table
    yPosition = this.drawUsageTable(doc, yPosition, data);

    // Cost breakdown
    yPosition = this.drawCostBreakdown(doc, yPosition, data);

    // Payment information
    yPosition = this.drawPaymentInfo(doc, yPosition, data);

    // Footer with terms
    this.drawFooter(doc, data);
  }

  /**
   * Draw header section
   */
  private drawHeader(doc: PDFKit.PDFDocument, y: number): number {
    // Company name
    doc
      .fontSize(24)
      .fillColor(this.COLORS.primary)
      .font('Helvetica-Bold')
      .text('Axiom Studio', 50, y);

    // Tagline
    doc
      .fontSize(10)
      .fillColor(this.COLORS.lightText)
      .font('Helvetica')
      .text('Autonomous Development Platform', 50, y + 30);

    // Company address (right side)
    const rightX = 400;
    doc
      .fontSize(9)
      .fillColor(this.COLORS.text)
      .text('123 Innovation Drive', rightX, y, { align: 'right' })
      .text('San Francisco, CA 94102', rightX, y + 12, { align: 'right' })
      .text('United States', rightX, y + 24, { align: 'right' })
      .text('support@axiomstudio.ai', rightX, y + 36, { align: 'right' });

    // Horizontal line
    doc
      .strokeColor(this.COLORS.border)
      .lineWidth(2)
      .moveTo(50, y + 60)
      .lineTo(550, y + 60)
      .stroke();

    return y + 80;
  }

  /**
   * Draw invoice title and number
   */
  private drawInvoiceTitle(doc: PDFKit.PDFDocument, y: number, data: InvoiceData): number {
    doc
      .fontSize(32)
      .fillColor(this.COLORS.text)
      .font('Helvetica-Bold')
      .text('INVOICE', 50, y);

    doc
      .fontSize(12)
      .fillColor(this.COLORS.lightText)
      .font('Helvetica')
      .text(`Invoice Number: ${data.invoiceNumber}`, 50, y + 40);

    // Status badge
    const statusColor = data.status === 'paid' ? '#10b981' : data.status === 'draft' ? '#f59e0b' : '#ef4444';
    const statusText = data.status.toUpperCase();
    
    doc
      .fontSize(14)
      .fillColor(statusColor)
      .font('Helvetica-Bold')
      .text(statusText, 400, y + 10, { align: 'right' });

    return y + 70;
  }

  /**
   * Draw customer information
   */
  private drawCustomerInfo(doc: PDFKit.PDFDocument, y: number, data: InvoiceData): number {
    doc
      .fontSize(12)
      .fillColor(this.COLORS.text)
      .font('Helvetica-Bold')
      .text('BILL TO:', 50, y);

    doc
      .fontSize(11)
      .font('Helvetica')
      .text(data.userName, 50, y + 20)
      .text(data.userEmail, 50, y + 35)
      .fillColor(this.COLORS.lightText)
      .fontSize(9)
      .text(`Customer ID: ${data.userId.substring(0, 8)}`, 50, y + 50);

    return y + 80;
  }

  /**
   * Draw invoice details (dates, period)
   */
  private drawInvoiceDetails(doc: PDFKit.PDFDocument, y: number, data: InvoiceData): number {
    const rightX = 400;

    doc
      .fontSize(10)
      .fillColor(this.COLORS.text)
      .font('Helvetica-Bold')
      .text('Invoice Date:', rightX, y, { align: 'right' })
      .font('Helvetica')
      .text(this.formatDate(new Date()), rightX + 80, y, { align: 'right' });

    doc
      .font('Helvetica-Bold')
      .text('Billing Period:', rightX, y + 15, { align: 'right' })
      .font('Helvetica')
      .text(
        `${this.formatDate(data.periodStart)} - ${this.formatDate(data.periodEnd)}`,
        rightX + 80,
        y + 15,
        { align: 'right' }
      );

    if (data.paidAt) {
      doc
        .font('Helvetica-Bold')
        .text('Paid Date:', rightX, y + 30, { align: 'right' })
        .font('Helvetica')
        .fillColor('#10b981')
        .text(this.formatDate(data.paidAt), rightX + 80, y + 30, { align: 'right' });
    }

    return y + 60;
  }

  /**
   * Draw usage table
   */
  private drawUsageTable(doc: PDFKit.PDFDocument, y: number, data: InvoiceData): number {
    // Table header
    doc
      .fontSize(12)
      .fillColor(this.COLORS.text)
      .font('Helvetica-Bold')
      .text('USAGE DETAILS', 50, y);

    y += 25;

    // Table background
    doc
      .rect(50, y, 500, 25)
      .fill(this.COLORS.background);

    // Table headers
    doc
      .fontSize(10)
      .fillColor(this.COLORS.text)
      .font('Helvetica-Bold')
      .text('Resource', 60, y + 8)
      .text('Usage', 250, y + 8)
      .text('Rate', 350, y + 8)
      .text('Amount', 450, y + 8, { align: 'right' });

    y += 30;

    // Table rows
    const rows = [
      {
        resource: 'CPU Time',
        usage: `${data.usage.cpuTime.toFixed(2)} seconds`,
        rate: '$0.0001/sec',
        amount: data.pricing.breakdown.cpuCost,
      },
      {
        resource: 'AI Calls',
        usage: `${data.usage.aiCalls} calls`,
        rate: '$0.01/call',
        amount: data.pricing.breakdown.aiCallsCost,
      },
      {
        resource: 'Storage',
        usage: `${data.usage.storageMb.toFixed(2)} MB`,
        rate: '$0.0001/MB',
        amount: data.pricing.breakdown.storageCost,
      },
      {
        resource: 'Deployments',
        usage: `${data.usage.deployments} deploys`,
        rate: '$0.10/deploy',
        amount: data.pricing.breakdown.deploymentCost,
      },
      {
        resource: 'Base Fee',
        usage: `${data.planType} plan`,
        rate: 'Monthly',
        amount: data.pricing.breakdown.baseFee,
      },
    ];

    if (data.pricing.breakdown.overageCost > 0) {
      rows.push({
        resource: 'Overage Fees',
        usage: 'Exceeded quota',
        rate: '2x rate',
        amount: data.pricing.breakdown.overageCost,
      });
    }

    doc.fontSize(9).fillColor(this.COLORS.text).font('Helvetica');

    rows.forEach((row, index) => {
      const rowY = y + index * 20;

      // Alternating row background
      if (index % 2 === 0) {
        doc.rect(50, rowY, 500, 20).fill('#ffffff');
      }

      doc
        .fillColor(this.COLORS.text)
        .text(row.resource, 60, rowY + 5)
        .text(row.usage, 250, rowY + 5)
        .text(row.rate, 350, rowY + 5)
        .text(`$${row.amount.toFixed(2)}`, 450, rowY + 5, { align: 'right' });
    });

    return y + rows.length * 20 + 20;
  }

  /**
   * Draw cost breakdown
   */
  private drawCostBreakdown(doc: PDFKit.PDFDocument, y: number, data: InvoiceData): number {
    // Draw line separator
    doc
      .strokeColor(this.COLORS.border)
      .lineWidth(1)
      .moveTo(50, y)
      .lineTo(550, y)
      .stroke();

    y += 20;

    const rightX = 450;

    // Subtotal
    doc
      .fontSize(10)
      .fillColor(this.COLORS.text)
      .font('Helvetica')
      .text('Subtotal:', 350, y)
      .text(`$${data.pricing.subtotal.toFixed(2)}`, rightX, y, { align: 'right' });

    // Tax
    doc
      .text('Tax (10%):', 350, y + 15)
      .text(`$${data.pricing.tax.toFixed(2)}`, rightX, y + 15, { align: 'right' });

    // Total
    doc
      .fontSize(14)
      .font('Helvetica-Bold')
      .fillColor(this.COLORS.primary)
      .text('TOTAL:', 350, y + 40)
      .text(`$${data.pricing.total.toFixed(2)}`, rightX, y + 40, { align: 'right' });

    return y + 80;
  }

  /**
   * Draw payment information
   */
  private drawPaymentInfo(doc: PDFKit.PDFDocument, y: number, data: InvoiceData): number {
    doc
      .fontSize(10)
      .fillColor(this.COLORS.text)
      .font('Helvetica-Bold')
      .text('PAYMENT INFORMATION', 50, y);

    if (data.status === 'paid') {
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#10b981')
        .text('✓ Payment received', 50, y + 20)
        .fillColor(this.COLORS.lightText)
        .text(`Paid on ${this.formatDate(data.paidAt!)}`, 50, y + 35);
    } else {
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor(this.COLORS.lightText)
        .text('Payment Method: Credit Card (ending in ****)', 50, y + 20)
        .text('Due Date: Upon receipt', 50, y + 35);
    }

    return y + 60;
  }

  /**
   * Draw footer with terms
   */
  private drawFooter(doc: PDFKit.PDFDocument, data: InvoiceData): void {
    const footerY = 700;

    // Horizontal line
    doc
      .strokeColor(this.COLORS.border)
      .lineWidth(1)
      .moveTo(50, footerY)
      .lineTo(550, footerY)
      .stroke();

    // Terms and conditions
    doc
      .fontSize(8)
      .fillColor(this.COLORS.lightText)
      .font('Helvetica')
      .text('Terms & Conditions:', 50, footerY + 10)
      .fontSize(7)
      .text(
        'Payment is due upon receipt. Late payments may result in service suspension. ' +
          'All charges are non-refundable. For questions, contact support@axiomstudio.ai',
        50,
        footerY + 25,
        { width: 500, align: 'left' }
      );

    // Thank you message
    doc
      .fontSize(9)
      .fillColor(this.COLORS.primary)
      .font('Helvetica-Bold')
      .text('Thank you for using Axiom Studio!', 50, footerY + 60, {
        width: 500,
        align: 'center',
      });

    // Page number
    doc
      .fontSize(8)
      .fillColor(this.COLORS.lightText)
      .font('Helvetica')
      .text(`Page 1 of 1`, 50, 770, { align: 'center', width: 500 });
  }

  /**
   * Generate invoice from database record
   */
  async generateFromInvoiceId(invoiceId: string): Promise<InvoiceGenerationResult> {
    try {
      // Get invoice data with subscription and user
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          subscription: {
            include: {
              user: true,
            },
          },
        },
      });

      if (!invoice) {
        throw new Error('Invoice not found');
      }

      const subscription = invoice.subscription;
      const user = subscription.user;

      // Get usage for period
      const usageRecords = await prisma.billingUsage.aggregate({
        where: {
          userId: invoice.userId,
          timestamp: invoice.periodStart && invoice.periodEnd ? {
            gte: invoice.periodStart,
            lte: invoice.periodEnd,
          } : undefined,
        },
        _sum: {
          cpuTime: true,
          aiCalls: true,
          storageMb: true,
          deployments: true,
          memoryMb: true,
          bandwidthMb: true,
          builds: true,
          tokensUsed: true,
        },
      });

      const usage: AggregatedUsage = {
        userId: invoice.userId,
        cpuTime: usageRecords._sum?.cpuTime || 0,
        aiCalls: usageRecords._sum?.aiCalls || 0,
        storageMb: usageRecords._sum?.storageMb || 0,
        deployments: usageRecords._sum?.deployments || 0,
        memoryMb: usageRecords._sum?.memoryMb || 0,
        bandwidthMb: usageRecords._sum?.bandwidthMb || 0,
        builds: usageRecords._sum?.builds || 0,
        tokensUsed: usageRecords._sum?.tokensUsed || 0,
      };

      const pricing: PricingResult = {
        subtotal: invoice.subtotal,
        tax: invoice.tax,
        total: invoice.total,
        breakdown: {
          baseFee: 0, // Not stored separately, would need recalculation
          cpuCost: 0,
          aiCallsCost: 0,
          storageCost: 0,
          deploymentCost: 0,
          overageCost: 0,
        },
      };

      const invoiceData: InvoiceData = {
        invoiceNumber: invoice.invoiceNumber,
        userId: invoice.userId,
        userName: user.firstName || user.username || 'N/A',
        userEmail: user.email,
        periodStart: invoice.periodStart || new Date(),
        periodEnd: invoice.periodEnd || new Date(),
        pricing,
        usage,
        planType: subscription?.planType || 'free',
        status: invoice.status as any,
        paidAt: invoice.paidAt || undefined,
      };

      return await this.generateInvoice(invoiceData);
    } catch (error) {
      console.error('[InvoiceGenerator] Error generating from invoice ID:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Ensure invoices directory exists
   */
  private async ensureDirectoryExists(): Promise<void> {
    try {
      await fs.mkdir(this.INVOICES_DIR, { recursive: true });
    } catch (error) {
      console.error('[InvoiceGenerator] Error creating invoices directory:', error);
    }
  }

  /**
   * Format date for display
   */
  private formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  /**
   * Delete invoice file
   */
  async deleteInvoice(invoiceNumber: string): Promise<void> {
    try {
      const fileName = `invoice-${invoiceNumber}.pdf`;
      const filePath = path.join(this.INVOICES_DIR, fileName);
      await fs.unlink(filePath);
      console.log(`[InvoiceGenerator] Invoice deleted: ${invoiceNumber}`);
    } catch (error) {
      console.error('[InvoiceGenerator] Error deleting invoice:', error);
    }
  }

  /**
   * Get invoice file path
   */
  getInvoicePath(invoiceNumber: string): string {
    return path.join(this.INVOICES_DIR, `invoice-${invoiceNumber}.pdf`);
  }
}

// Export singleton instance
export const invoiceGenerator = new InvoiceGenerator();
