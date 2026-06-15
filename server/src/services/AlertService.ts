import { Alert, IAlert } from '../models/Alert';
import { AlertRoutingRule } from '../models/AlertRoutingRule';
import { AlertDelivery, IAlertDelivery } from '../models/AlertDelivery';
import { Build } from '../models/Build';
import { eventBus, BuildStatusEvent } from '../events/EventBus';
import { responsibilityResolver } from './ResponsibilityResolver';
import { getDispatcher } from './dispatchers';
import { ALERT_ROUTING } from '@ci-monitor/shared';
import { logger } from '../utils/logger';

export class AlertService {
  constructor() {
    this.setupListeners();
  }

  private setupListeners(): void {
    eventBus.on('build:status_changed', (data) => this.evaluateBuildAlerts(data));
    eventBus.on('build:completed', (data) => this.evaluateDurationAlerts(data));
  }

  private async evaluateBuildAlerts(data: BuildStatusEvent): Promise<void> {
    if (data.status !== 'failure') return;

    const alerts = await Alert.find({
      $or: [{ repository: data.repoId }, { repository: null }],
      type: 'build_failure',
      isActive: true,
    }).lean();

    for (const alert of alerts) {
      if (alert.condition.operator === 'consecutive_failures') {
        const recentBuilds = await Build.find({ repository: data.repoId })
          .sort({ createdAt: -1 })
          .limit(alert.condition.value)
          .select('status')
          .lean();

        const allFailed = recentBuilds.every((b) => b.status === 'failure');
        if (!allFailed) continue;
      }

      await this.triggerAlert(
        alert as any,
        `Build failed on ${data.branch} (${data.commit.sha.slice(0, 7)})`,
        data
      );
    }
  }

  private async evaluateDurationAlerts(data: BuildStatusEvent): Promise<void> {
    const build = await Build.findById(data.buildId).lean();
    if (!build?.duration) return;

    const alerts = await Alert.find({
      $or: [{ repository: data.repoId }, { repository: null }],
      type: 'duration_threshold',
      isActive: true,
    }).lean();

    for (const alert of alerts) {
      const threshold = alert.condition.value;
      const exceeded =
        (alert.condition.operator === 'gt' && build.duration > threshold) ||
        (alert.condition.operator === 'lt' && build.duration < threshold);

      if (exceeded) {
        await this.triggerAlert(
          alert as any,
          `Build duration ${Math.round(build.duration / 1000)}s exceeded threshold ${Math.round(threshold / 1000)}s`,
          data
        );
      }
    }
  }

  private async triggerAlert(alert: IAlert, message: string, event: BuildStatusEvent): Promise<void> {
    await Alert.findByIdAndUpdate(alert._id, {
      lastTriggeredAt: new Date(),
      $inc: { triggerCount: 1 },
    });

    // Global broadcast for ops dashboard (backward compat)
    eventBus.emit('alert:fired', {
      alertId: alert._id.toString(),
      type: alert.type,
      message,
      repository: alert.repository?.toString() || null,
      severity: alert.type === 'build_failure' ? 'critical' : 'warning',
    });

    // Precision routing
    await this.routeAlertToRecipients(alert, message, event);

    logger.info({ alertId: alert._id, type: alert.type, message }, 'Alert triggered');
  }

  private async routeAlertToRecipients(alert: IAlert, message: string, event: BuildStatusEvent): Promise<void> {
    const rules = await AlertRoutingRule.find({
      $or: [{ repository: event.repoId }, { repository: null }],
      alertType: alert.type,
      isActive: true,
    });

    if (rules.length === 0) return;

    for (const rule of rules) {
      const recipients = await responsibilityResolver.resolveResponsible(event, rule.responsibilityType);

      for (const recipient of recipients) {
        for (const channel of rule.channels) {
          const target = this.getTargetForChannel(recipient, channel);
          if (!target) continue;

          const delivery = await AlertDelivery.create({
            alert: alert._id,
            recipient: recipient._id,
            channel,
            target,
            status: 'pending',
            attempts: 0,
          });

          this.dispatchWithRetry(delivery, alert.type, message);
        }
      }
    }
  }

  private getTargetForChannel(user: any, channel: 'websocket' | 'email' | 'slack'): string {
    switch (channel) {
      case 'email':
        return user.email || '';
      case 'slack':
        return user.email || '';
      case 'websocket':
        return user._id.toString();
      default:
        return '';
    }
  }

  private async dispatchWithRetry(delivery: IAlertDelivery, alertType: string, message: string): Promise<void> {
    const dispatcher = getDispatcher(delivery.channel);
    const subject = `Alert: ${alertType.replace(/_/g, ' ')}`;

    for (let attempt = 1; attempt <= ALERT_ROUTING.MAX_RETRIES; attempt++) {
      delivery.attempts = attempt;
      delivery.lastAttemptAt = new Date();

      const result = await dispatcher.dispatch(delivery, subject, message);

      if (result.success) {
        delivery.status = 'delivered';
        delivery.deliveredAt = new Date();
        await delivery.save();
        return;
      }

      delivery.errorMessage = result.error || 'Unknown error';

      if (attempt < ALERT_ROUTING.MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, ALERT_ROUTING.RETRY_DELAY_MS * attempt));
      }
    }

    delivery.status = 'failed';
    await delivery.save();
    logger.error({ deliveryId: delivery._id, channel: delivery.channel }, 'Alert delivery failed after retries');
  }

  async createAlert(input: any): Promise<IAlert> {
    return Alert.create(input);
  }

  async getAlerts(filter: { repository?: string; isActive?: boolean }) {
    const query: any = {};
    if (filter.repository) query.repository = filter.repository;
    if (filter.isActive !== undefined) query.isActive = filter.isActive;
    return Alert.find(query).sort({ createdAt: -1 }).lean();
  }

  async updateAlert(alertId: string, update: Partial<IAlert>): Promise<IAlert | null> {
    return Alert.findByIdAndUpdate(alertId, update, { new: true });
  }

  async deleteAlert(alertId: string): Promise<boolean> {
    const result = await Alert.findByIdAndDelete(alertId);
    return !!result;
  }

  async getDeliveryStats(since?: Date) {
    const match: any = {};
    if (since) match.createdAt = { $gte: since };

    const stats = await AlertDelivery.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const total = stats.reduce((acc, s) => acc + s.count, 0);
    const delivered = stats.find((s) => s._id === 'delivered')?.count || 0;
    const deliveryRate = total > 0 ? delivered / total : 1;

    return { total, delivered, deliveryRate, breakdown: stats };
  }
}

export const alertService = new AlertService();
