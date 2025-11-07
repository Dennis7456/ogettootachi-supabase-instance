import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';
import { config } from '../config';

export interface Alert {
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  component: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface AlertChannel {
  type: 'email' | 'webhook' | 'slack';
  enabled: boolean;
  config: Record<string, unknown>;
}

export class AlertingService {
  private emailTransporter: nodemailer.Transporter | null = null;
  private alertHistory: Alert[] = [];
  private maxHistorySize = 1000;

  constructor() {
    this.initializeEmailTransporter();
  }

  /**
   * Initialize email transporter for alerts
   */
  private initializeEmailTransporter(): void {
    try {
      if (config.email?.host && config.email?.user) {
        this.emailTransporter = nodemailer.createTransport({
          host: config.email.host,
          port: config.email.port || 587,
          secure: config.email.port === 465,
          auth: {
            user: config.email.user,
            pass: config.email.password,
          },
        });

        logger.info('Email alerting initialized');
      } else {
        logger.warn('Email configuration missing, email alerts disabled');
      }
    } catch (error) {
      logger.error('Failed to initialize email transporter', { error });
    }
  }

  /**
   * Send an alert through configured channels
   */
  async sendAlert(alert: Alert): Promise<void> {
    // Add to history
    this.alertHistory.push(alert);
    if (this.alertHistory.length > this.maxHistorySize) {
      this.alertHistory.shift();
    }

    // Log the alert
    const logLevel = alert.severity === 'critical' ? 'error' : alert.severity === 'warning' ? 'warn' : 'info';
    logger[logLevel]('Alert triggered', {
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      component: alert.component,
      metadata: alert.metadata,
    });

    // Send through configured channels
    const promises: Promise<void>[] = [];

    if (this.emailTransporter && config.email?.alertEmail) {
      promises.push(this.sendEmailAlert(alert));
    }

    if (config.alerting?.webhookUrl) {
      promises.push(this.sendWebhookAlert(alert));
    }

    if (config.alerting?.slackWebhookUrl) {
      promises.push(this.sendSlackAlert(alert));
    }

    await Promise.allSettled(promises);
  }

  /**
   * Send alert via email
   */
  private async sendEmailAlert(alert: Alert): Promise<void> {
    if (!this.emailTransporter || !config.email?.alertEmail) {
      return;
    }

    try {
      const subject = `[${alert.severity.toUpperCase()}] ${alert.title}`;
      const html = this.formatEmailAlert(alert);

      await this.emailTransporter.sendMail({
        from: config.email.user,
        to: config.email.alertEmail,
        subject,
        html,
      });

      logger.info('Email alert sent', { title: alert.title });
    } catch (error) {
      logger.error('Failed to send email alert', { error, alert });
    }
  }

  /**
   * Format alert as HTML email
   */
  private formatEmailAlert(alert: Alert): string {
    const severityColor = {
      info: '#3498db',
      warning: '#f39c12',
      critical: '#e74c3c',
    }[alert.severity];

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: ${severityColor}; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
          .content { background-color: #f9f9f9; padding: 20px; border-radius: 0 0 5px 5px; }
          .metadata { background-color: #fff; padding: 15px; margin-top: 15px; border-left: 3px solid ${severityColor}; }
          .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>${alert.title}</h2>
            <p><strong>Severity:</strong> ${alert.severity.toUpperCase()}</p>
            <p><strong>Component:</strong> ${alert.component}</p>
          </div>
          <div class="content">
            <p>${alert.message}</p>
            ${alert.metadata ? `
              <div class="metadata">
                <h3>Additional Information</h3>
                <pre>${JSON.stringify(alert.metadata, null, 2)}</pre>
              </div>
            ` : ''}
          </div>
          <div class="footer">
            <p>Timestamp: ${alert.timestamp.toISOString()}</p>
            <p>Ogetto CMS Sync Service</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Send alert via webhook
   */
  private async sendWebhookAlert(alert: Alert): Promise<void> {
    if (!config.alerting?.webhookUrl) {
      return;
    }

    try {
      const response = await fetch(config.alerting.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alert),
      });

      if (!response.ok) {
        throw new Error(`Webhook returned ${response.status}`);
      }

      logger.info('Webhook alert sent', { title: alert.title });
    } catch (error) {
      logger.error('Failed to send webhook alert', { error, alert });
    }
  }

  /**
   * Send alert to Slack
   */
  private async sendSlackAlert(alert: Alert): Promise<void> {
    if (!config.alerting?.slackWebhookUrl) {
      return;
    }

    try {
      const color = {
        info: '#3498db',
        warning: '#f39c12',
        critical: '#e74c3c',
      }[alert.severity];

      const payload = {
        attachments: [
          {
            color,
            title: alert.title,
            text: alert.message,
            fields: [
              {
                title: 'Severity',
                value: alert.severity.toUpperCase(),
                short: true,
              },
              {
                title: 'Component',
                value: alert.component,
                short: true,
              },
              {
                title: 'Timestamp',
                value: alert.timestamp.toISOString(),
                short: false,
              },
            ],
            footer: 'Ogetto CMS Sync Service',
            ts: Math.floor(alert.timestamp.getTime() / 1000),
          },
        ],
      };

      const response = await fetch(config.alerting.slackWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Slack webhook returned ${response.status}`);
      }

      logger.info('Slack alert sent', { title: alert.title });
    } catch (error) {
      logger.error('Failed to send Slack alert', { error, alert });
    }
  }

  /**
   * Get alert history
   */
  getAlertHistory(limit?: number): Alert[] {
    if (limit) {
      return this.alertHistory.slice(-limit);
    }
    return [...this.alertHistory];
  }

  /**
   * Clear alert history
   */
  clearAlertHistory(): void {
    this.alertHistory = [];
  }

  /**
   * Predefined alert templates
   */
  async alertServiceDown(serviceName: string): Promise<void> {
    await this.sendAlert({
      severity: 'critical',
      title: `${serviceName} Service Down`,
      message: `The ${serviceName} service is not responding. Immediate attention required.`,
      component: serviceName.toLowerCase(),
      timestamp: new Date(),
    });
  }

  async alertHighErrorRate(errorRate: number): Promise<void> {
    await this.sendAlert({
      severity: 'warning',
      title: 'High Error Rate Detected',
      message: `Error rate has exceeded threshold: ${(errorRate * 100).toFixed(2)}%`,
      component: 'sync-service',
      timestamp: new Date(),
      metadata: { errorRate },
    });
  }

  async alertSyncFailure(entityType: string, error: string): Promise<void> {
    await this.sendAlert({
      severity: 'warning',
      title: 'Sync Operation Failed',
      message: `Failed to sync ${entityType}: ${error}`,
      component: 'sync',
      timestamp: new Date(),
      metadata: { entityType, error },
    });
  }

  async alertConflictBacklog(queueSize: number): Promise<void> {
    await this.sendAlert({
      severity: 'warning',
      title: 'Large Conflict Queue Backlog',
      message: `Conflict resolution queue has ${queueSize} unresolved conflicts`,
      component: 'conflict-resolution',
      timestamp: new Date(),
      metadata: { queueSize },
    });
  }

  async alertHighMemoryUsage(memoryMB: number): Promise<void> {
    await this.sendAlert({
      severity: 'warning',
      title: 'High Memory Usage',
      message: `Memory usage has reached ${memoryMB}MB`,
      component: 'resources',
      timestamp: new Date(),
      metadata: { memoryMB },
    });
  }

  async alertQueueStalled(queueName: string, waitingJobs: number): Promise<void> {
    await this.sendAlert({
      severity: 'critical',
      title: 'Queue Processing Stalled',
      message: `Queue ${queueName} has ${waitingJobs} waiting jobs but no processing activity`,
      component: 'queue',
      timestamp: new Date(),
      metadata: { queueName, waitingJobs },
    });
  }
}
