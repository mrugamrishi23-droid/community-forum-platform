import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', { maxRetriesPerRequest: null });
  private queue = new Queue('forum-jobs', { connection: this.connection });
  private worker?: Worker;
  async onModuleInit() {
    this.worker = new Worker('forum-jobs', async job => {
      if (job.name === 'daily-digest') return { scheduled: true, userId: job.data.userId || null };
      if (job.name === 'moderation-triage') return { triaged: true, flagId: job.data.flagId };
      if (job.name === 'webhook-dispatch') return { dispatched: true, webhookId: job.data.webhookId };
      return { ignored: true };
    }, { connection: this.connection });
    await this.queue.add('daily-digest', {}, { repeat: { pattern: '0 9 * * *' }, removeOnComplete: 100 });
  }
  async enqueueModeration(flagId: string) { return this.queue.add('moderation-triage', { flagId }); }
  async enqueueWebhook(webhookId: string, payload: unknown) { return this.queue.add('webhook-dispatch', { webhookId, payload }); }
  async onModuleDestroy() { await this.worker?.close(); await this.queue.close(); await this.connection.quit(); }
}
