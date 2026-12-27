import { beforeEach, describe, expect, it, vi } from "vitest";

const runAgent = vi.hoisted(() => vi.fn());
const recordCronRun = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@/lib/agent/run", () => ({ runAgent }));
vi.mock("@/lib/cronHealth", () => ({ recordCronRun }));

import { agentTick } from "@/lib/agent/timer";

describe("agent timer", () => {
  beforeEach(() => {
    runAgent.mockReset();
    recordCronRun.mockClear();
  });

  it("records nothing while the agent is off", async () => {
    runAgent.mockResolvedValue({ off: true, drafts: 0, companies: 0 });
    await agentTick();
    expect(recordCronRun).not.toHaveBeenCalled();
  });

  it("never runs two rounds at once, and a failure does not stop the next one", async () => {
    let fail = (_: Error) => {};
    runAgent.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const first = agentTick();
    await agentTick();
    expect(runAgent).toHaveBeenCalledTimes(1);
    fail(new Error("no database"));
    await first;
    expect(recordCronRun).toHaveBeenCalledWith("agent", false, "no database");
    runAgent.mockResolvedValue({ drafts: 1, companies: 0 });
    await agentTick();
    expect(recordCronRun).toHaveBeenLastCalledWith("agent", true, undefined);
  });
});
