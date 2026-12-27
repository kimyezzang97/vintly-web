import { describe, expect, it } from "vitest";
import { SingleFlight } from "./singleFlight";

describe("SingleFlight", () => {
  it("동시에 여러 번 호출해도 작업은 1회만 실행하고 결과를 공유한다", async () => {
    const flight = new SingleFlight<boolean>();
    let calls = 0;
    let resolveFn!: (value: boolean) => void;
    const deferred = new Promise<boolean>((resolve) => {
      resolveFn = resolve;
    });

    const p1 = flight.run(() => {
      calls++;
      return deferred;
    });
    const p2 = flight.run(() => {
      calls++;
      return Promise.resolve(false);
    });
    const p3 = flight.run(() => {
      calls++;
      return Promise.resolve(false);
    });

    expect(calls).toBe(1);
    resolveFn(true);

    expect(await Promise.all([p1, p2, p3])).toEqual([true, true, true]);
    expect(calls).toBe(1);
  });

  it("완료 후 다음 호출은 새 작업을 실행한다", async () => {
    const flight = new SingleFlight<number>();
    let count = 0;

    expect(await flight.run(async () => ++count)).toBe(1);
    expect(await flight.run(async () => ++count)).toBe(2);
  });

  it("예외가 발생해도 동시 호출자에게 전파되고 이후 재호출이 가능하다", async () => {
    const flight = new SingleFlight<number>();
    let rejectFn!: (reason?: unknown) => void;
    const deferred = new Promise<number>((_, reject) => {
      rejectFn = reject;
    });

    const p1 = flight.run(() => deferred);
    const p2 = flight.run(() => Promise.resolve(99));

    rejectFn(new Error("boom"));

    await expect(p1).rejects.toThrow("boom");
    await expect(p2).rejects.toThrow("boom");
    expect(await flight.run(async () => 42)).toBe(42);
  });
});
