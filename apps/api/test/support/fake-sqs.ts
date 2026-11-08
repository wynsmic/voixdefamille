import { randomUUID } from 'node:crypto';
import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  type Message,
  ReceiveMessageCommand,
  SendMessageCommand,
} from '@aws-sdk/client-sqs';

interface Stored {
  id: string;
  body: string;
  receiveCount: number;
  receipt?: string;
  /** Epoch ms; the message is invisible before. */
  visibleAt: number;
  delaySeconds: number;
  attributes?: SendMessageCommand['input']['MessageAttributes'];
}

/** In-memory SQS: the four commands the job queue uses, with visibility and receive counts. */
export class FakeSqs {
  readonly queues = new Map<string, Stored[]>();
  /** Makes the next N SendMessage calls fail. */
  failSends = 0;

  messages(url: string): Stored[] {
    return this.queues.get(url) ?? [];
  }

  /** Makes every message of the queue visible now (skips delays and retry backoff). */
  makeVisible(url: string): void {
    for (const m of this.messages(url)) m.visibleAt = 0;
  }

  send(command: unknown): Promise<unknown> {
    if (command instanceof SendMessageCommand) {
      if (this.failSends > 0) {
        this.failSends--;
        return Promise.reject(new Error('SQS unavailable'));
      }
      const { QueueUrl, MessageBody, DelaySeconds = 0, MessageAttributes } = command.input;
      const id = randomUUID();
      this.queue(QueueUrl!).push({
        id,
        body: MessageBody!,
        receiveCount: 0,
        visibleAt: Date.now() + DelaySeconds * 1000,
        delaySeconds: DelaySeconds,
        attributes: MessageAttributes,
      });
      return Promise.resolve({ MessageId: id });
    }
    if (command instanceof ReceiveMessageCommand) {
      const { QueueUrl, MaxNumberOfMessages = 1 } = command.input;
      const now = Date.now();
      const out: Message[] = [];
      for (const m of this.queue(QueueUrl!)) {
        if (out.length >= MaxNumberOfMessages || m.visibleAt > now) continue;
        m.receiveCount++;
        m.receipt = randomUUID();
        m.visibleAt = now + 300_000;
        out.push({
          MessageId: m.id,
          ReceiptHandle: m.receipt,
          Body: m.body,
          Attributes: { ApproximateReceiveCount: String(m.receiveCount) },
        });
      }
      return Promise.resolve({ Messages: out });
    }
    if (command instanceof DeleteMessageCommand) {
      const { QueueUrl, ReceiptHandle } = command.input;
      const q = this.queue(QueueUrl!);
      const i = q.findIndex((m) => m.receipt === ReceiptHandle);
      if (i >= 0) q.splice(i, 1);
      return Promise.resolve({});
    }
    if (command instanceof ChangeMessageVisibilityCommand) {
      const { QueueUrl, ReceiptHandle, VisibilityTimeout = 0 } = command.input;
      const m = this.queue(QueueUrl!).find((x) => x.receipt === ReceiptHandle);
      if (m) m.visibleAt = Date.now() + VisibilityTimeout * 1000;
      return Promise.resolve({});
    }
    return Promise.reject(new Error('FakeSqs: unsupported command'));
  }

  private queue(url: string): Stored[] {
    if (!this.queues.has(url)) this.queues.set(url, []);
    return this.queues.get(url)!;
  }
}
