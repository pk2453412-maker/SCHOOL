export const cookies = async () => ({
  get: () => undefined,
});

export class NextResponse {
  static json(body: unknown, init?: { status?: number }) {
    return { body, status: init?.status ?? 200 };
  }
}

export default class MockRedis {
  async get() { return null; }
  async set() { return null; }
  async del() { return 0; }
  async scan() { return ["0", []]; }
}
