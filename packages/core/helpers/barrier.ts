/**
 * Barrier（屏障）类
 *
 * 用于同步多个异步操作流程的简单屏障机制。
 * 当多个异步任务需要在某个点上等待彼此完成时，可以使用此类进行协调。
 *
 * 工作原理：
 * 1. 创建时指定目标数量（targetCount）
 * 2. 每个参与者调用 signal() 表示已到达屏障
 * 3. 当到达屏障的参与者数量达到目标数量时，屏障解除
 * 4. 所有等待中的 wait() 调用都会被 resolve
 *
 * @example
 * ```typescript
 * // 创建一个需要3个参与者的屏障
 * const barrier = new Barrier(3);
 *
 * // 模拟三个并行任务
 * async function task1() {
 *   console.log('任务1开始');
 *   await someAsyncWork();
 *   console.log('任务1到达屏障');
 *   await barrier.signalAndWait();
 *   console.log('任务1继续执行');
 * }
 *
 * async function task2() {
 *   console.log('任务2开始');
 *   await someOtherAsyncWork();
 *   console.log('任务2到达屏障');
 *   await barrier.signalAndWait();
 *   console.log('任务2继续执行');
 * }
 *
 * async function task3() {
 *   console.log('任务3开始');
 *   await yetAnotherAsyncWork();
 *   console.log('任务3到达屏障');
 *   await barrier.signalAndWait();
 *   console.log('任务3继续执行');
 * }
 *
 * // 并行执行所有任务，它们会在屏障处同步
 * Promise.all([task1(), task2(), task3()]);
 * ```
 *
 * 应用场景：
 * - 初始化阶段等待所有模块加载完成
 * - 并行任务在某个检查点同步
 * - 分布式系统中的协调机制
 */
export class Barrier {
  /**
   * 当前已到达屏障的参与者数量
   */
  private currentCount: number;

  /**
   * 目标参与者数量，达到此数量时屏障解除
   */
  private targetCount: number;

  /**
   * 用于等待屏障解除的 Promise
   */
  private promise: Promise<void>;

  /**
   * 解除屏障的 resolve 函数
   */
  private resolve: () => void;

  /**
   * 创建一个新的屏障实例
   *
   * @param targetCount - 需要到达屏障的参与者目标数量
   *
   * @example
   * ```typescript
   * // 创建需要5个参与者同步的屏障
   * const barrier = new Barrier(5);
   * ```
   */
  constructor(targetCount: number) {
    this.currentCount = 0;
    this.targetCount = targetCount;

    this.promise = new Promise<void>(resolve => {
      this.resolve = resolve;
    });
  }

  /**
   * 发出信号表示一个参与者已到达屏障
   *
   * 当到达屏障的参与者数量达到 targetCount 时，屏障将被解除，
   * 所有等待中的 wait() 调用都会被 resolve。
   *
   * @example
   * ```typescript
   * const barrier = new Barrier(2);
   *
   * // 任务1发出信号
   * barrier.signal();
   *
   * // 任务2发出信号，此时屏障解除
   * barrier.signal();
   * ```
   */
  public signal(): void {
    this.currentCount += 1;
    if (this.currentCount === this.targetCount) {
      this.resolve();
    }
  }

  /**
   * 等待屏障被解除
   *
   * @returns 当屏障解除时 resolve 的 Promise
   *
   * @example
   * ```typescript
   * const barrier = new Barrier(2);
   *
   * // 在某处发出信号
   * setTimeout(() => barrier.signal(), 100);
   * setTimeout(() => barrier.signal(), 200);
   *
   * // 等待屏障解除
   * await barrier.wait();
   * console.log('屏障已解除！');
   * ```
   */
  public async wait(): Promise<void> {
    return this.promise;
  }

  /**
   * 发出信号并等待屏障被解除
   *
   * 这是 signal() 和 wait() 的组合方法，通常用于参与者到达屏障后
   * 需要等待其他参与者也到达的场景。
   *
   * @returns 当屏障解除时 resolve 的 Promise
   *
   * @example
   * ```typescript
   * const barrier = new Barrier(3);
   *
   * async function worker(id: number) {
   *   console.log(`Worker ${id} 正在工作...`);
   *   await doWork();
   *   console.log(`Worker ${id} 到达屏障，等待其他 worker...`);
   *   await barrier.signalAndWait();
   *   console.log(`Worker ${id} 屏障解除，继续执行后续任务`);
   * }
   *
   * Promise.all([worker(1), worker(2), worker(3)]);
   * ```
   */
  public async signalAndWait(): Promise<void> {
    this.signal();
    return this.wait();
  }
}
