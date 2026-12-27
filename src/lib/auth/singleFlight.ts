/**
 * 동일한 비동기 작업을 동시에 여러 곳에서 요청할 때 한 번만 실행하고
 * 그 결과(성공/예외)를 모든 동시 호출자에게 공유합니다.
 * 백엔드 RTR CAS 재사용 탐지(동시 reissue 시 Redis 세션 삭제) 방지용.
 */
export class SingleFlight<T> {
  private inFlight: Promise<T> | null = null;

  run(action: () => Promise<T>): Promise<T> {
    if (this.inFlight) {
      return this.inFlight;
    }

    let promise: Promise<T> | null = null;
    const current = (async () => {
      try {
        return await action();
      } finally {
        if (this.inFlight === promise) {
          this.inFlight = null;
        }
      }
    })();

    promise = current;
    this.inFlight = current;
    return current;
  }
}
