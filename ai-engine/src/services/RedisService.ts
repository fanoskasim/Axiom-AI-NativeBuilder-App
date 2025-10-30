import Redis from 'ioredis';

export class RedisService {
  private client: Redis;
  private publisher: Redis;
  private subscriber: Redis;
  private isConnected: boolean = false;

  constructor(private redisUrl: string) {
    this.client = new Redis(redisUrl);
    this.publisher = new Redis(redisUrl);
    this.subscriber = new Redis(redisUrl);
  }

  async connect(): Promise<void> {
    await Promise.all([
      this.client.ping(),
      this.publisher.ping(),
      this.subscriber.ping(),
    ]);
    this.isConnected = true;
  }

  async disconnect(): Promise<void> {
    await Promise.all([
      this.client.quit(),
      this.publisher.quit(),
      this.subscriber.quit(),
    ]);
    this.isConnected = false;
  }

  getClient(): Redis {
    return this.client;
  }

  async publish(channel: string, message: any): Promise<void> {
    const payload = typeof message === 'string' ? message : JSON.stringify(message);
    await this.publisher.publish(channel, payload);
  }

  async subscribe(channel: string, callback: (message: any) => void): Promise<void> {
    await this.subscriber.subscribe(channel);
    this.subscriber.on('message', (ch, msg) => {
      if (ch === channel) {
        try {
          const parsed = JSON.parse(msg);
          callback(parsed);
        } catch {
          callback(msg);
        }
      }
    });
  }

  async set(key: string, value: any, expirySeconds?: number): Promise<void> {
    const payload = typeof value === 'string' ? value : JSON.stringify(value);
    if (expirySeconds) {
      await this.client.setex(key, expirySeconds, payload);
    } else {
      await this.client.set(key, payload);
    }
  }

  async get(key: string): Promise<any> {
    const value = await this.client.get(key);
    if (!value) return null;
    
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }
}
