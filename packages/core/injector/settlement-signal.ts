/**
 * 结算信号模块
 *
 * SettlementSignal 用于信号化提供者/实例的解析完成状态。
 * 这是处理异步实例化和循环依赖检测的核心机制。
 *
 * 核心功能：
 * - 信号完成：调用 complete() 或 error() 解析 Promise
 * - 循环检测：通过 refs 集合检测循环依赖
 * - 异步协调：允许多个依赖等待同一个实例的解析
 *
 * @example
 * ```typescript
 * // 创建信号
 * const signal = new SettlementSignal();
 *
 * // 等待解析完成
 * const promise = signal.asPromise();
 *
 * // 在某处完成解析
 * signal.complete();
 *
 * // 或者报告错误
 * signal.error(new Error('Failed to resolve'));
 * ```
 *
 * @module
 */

/**
 * 结算信号类
 *
 * 用于信号化提供者/实例的解析完成状态。
 * 调用 `complete` 或 `error` 会解析由 `asPromise` 返回的 Promise。
 * 可用于检测循环依赖。
 *
 * 工作原理：
 * 1. 创建信号时初始化一个 Promise
 * 2. 当实例解析开始时，将信号附加到实例包装器
 * 3. 其他等待此实例的依赖可以通过 asPromise() 等待
 * 4. 解析完成时调用 complete()，失败时调用 error()
 * 5. 通过 insertRef/isCycle 检测循环依赖
 *
 * @example
 * ```typescript
 * // 在 Injector 中使用
 * const signal = new SettlementSignal();
 * instancePerContext.donePromise = signal.asPromise();
 * instancePerContext.isPending = true;
 *
 * try {
 *   // 解析实例...
 *   const instance = await createInstance();
 *   signal.complete();
 * } catch (err) {
 *   signal.error(err);
 * }
 *
 * // 检测循环依赖
 * signal.insertRef(wrapperA.id);
 * if (signal.isCycle(wrapperB.id)) {
 *   throw new CircularDependencyException();
 * }
 * ```
 */
export class SettlementSignal {
  /** 依赖引用集合，用于循环检测 */
  private readonly _refs = new Set();
  /** 结算 Promise */
  private readonly settledPromise: Promise<unknown>;
  /** 结算函数 */
  private settleFn!: (err?: unknown) => void;
  /** 是否已完成 */
  private completed = false;

  /**
   * 构造函数
   *
   * 初始化结算 Promise 和结算函数
   */
  constructor() {
    this.settledPromise = new Promise<unknown>(resolve => {
      this.settleFn = resolve;
    });
  }

  /**
   * 完成信号
   *
   * 解析由 `asPromise` 返回的 Promise（成功）。
   *
   * @example
   * ```typescript
   * // 实例解析成功后
   * signal.complete();
   *
   * // 之后 asPromise() 返回的 Promise 会 resolve
   * await signal.asPromise(); // 继续执行
   * ```
   */
  public complete() {
    this.completed = true;
    this.settleFn();
  }

  /**
   * 错误信号
   *
   * 用给定的错误拒绝由 `asPromise` 返回的 Promise。
   *
   * @param err - 用于拒绝 Promise 的错误
   *
   * @example
   * ```typescript
   * try {
   *   await createInstance();
   *   signal.complete();
   * } catch (err) {
   *   signal.error(err);
   *   // asPromise() 返回的 Promise 会 reject
   * }
   * ```
   */
  public error(err: unknown) {
    this.completed = true;
    this.settleFn(err);
  }

  /**
   * 获取结算 Promise
   *
   * 返回一个 Promise，在调用 `complete` 或 `error` 时解析。
   *
   * @returns 结算 Promise
   *
   * @example
   * ```typescript
   * // 等待实例解析完成
   * const result = await signal.asPromise();
   *
   * if (result instanceof Error) {
   *   // 处理错误
   * } else {
   *   // 继续执行
   * }
   * ```
   */
  public asPromise() {
    return this.settledPromise;
  }

  /**
   * 插入依赖引用
   *
   * 记录信号宿主依赖的包装器 ID。
   * 用于后续的循环依赖检测。
   *
   * @param wrapperId - 要插入的包装器 ID
   *
   * @example
   * ```typescript
   * // 当 ServiceA 依赖 ServiceB 时
   * serviceASignal.insertRef(serviceBWrapper.id);
   * ```
   */
  public insertRef(wrapperId: string) {
    this._refs.add(wrapperId);
  }

  /**
   * 检测循环依赖
   *
   * 检查给定的包装器 ID 是否会导致循环依赖。
   * 如果信号未完成且 refs 中包含该 ID，则存在循环。
   *
   * @param wrapperId - 要检查的包装器 ID
   * @returns 如果存在循环依赖返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * // 假设 A -> B -> C -> A 的依赖链
   * // 当解析 A 时，signal 记录了 B、C 的引用
   * // 当 C 试图依赖 A 时：
   * if (cSignal.isCycle(aWrapper.id)) {
   *   throw new CircularDependencyException('A');
   * }
   *
   * // 检测逻辑：
   * // - 如果信号已完成（completed = true），则不会形成循环
   * // - 如果 wrapperId 在 refs 中，说明存在循环依赖
   * ```
   */
  public isCycle(wrapperId: string) {
    return !this.completed && this._refs.has(wrapperId);
  }
}
