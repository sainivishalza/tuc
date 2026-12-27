/** Features that write to people or post outside. Each stays off until the owner switches it on in Admin, Switches. */
export const FLAGS = {
  alerts: { title: "Product alerts", text: "Visitors can ask for an email when a new product matches their search or a price drops. They confirm their address first." },
} as const;

export type Flag = keyof typeof FLAGS;

export function isFlag(value: string): value is Flag {
  return Object.hasOwn(FLAGS, value);
}

export function readFlags(value: unknown): Record<Flag, boolean> {
  const saved = (value ?? {}) as Record<string, unknown>;
  return Object.fromEntries(Object.keys(FLAGS).map((key) => [key, saved[key] === true])) as Record<Flag, boolean>;
}
