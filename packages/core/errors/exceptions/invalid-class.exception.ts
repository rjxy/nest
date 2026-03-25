/**
 * @module @nestjs/core/errors/exceptions/invalid-class.exception
 * @description 无效类异常 - 当尝试实例化不可构造的值时抛出
 *
 * InvalidClassException 在使用 ModuleRef.create() 方法尝试
 * 实例化一个不可构造的值（非类）时被抛出。
 *
 * @remarks
 * ModuleRef.create() 的限制：
 * - 只能实例化类（构造函数）
 * - 不能用于字符串、数字、对象字面量等值
 * - 不能用于箭头函数或普通函数
 *
 * @example 错误用法
 * ```typescript
 * import { ModuleRef } from '@nestjs/core';
 *
 * @Injectable()
 * class SomeService {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async createInstance() {
 *     // ❌ 错误: 尝试实例化字符串
 *     await this.moduleRef.create('not-a-class');
 *     // 抛出: InvalidClassException
 *     // "ModuleRef cannot instantiate class ('not-a-class' is not constructable)."
 *
 *     // ❌ 错误: 尝试实例化对象
 *     await this.moduleRef.create({ key: 'value' });
 *
 *     // ❌ 错误: 尝试实例化函数
 *     await this.moduleRef.create(() => {});
 *   }
 * }
 * ```
 *
 * @example 正确用法
 * ```typescript
 * @Injectable()
 * class DynamicService {
 *   constructor(private readonly config: ConfigService) {}
 * }
 *
 * @Injectable()
 * class SomeService {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async createInstance() {
 *     // ✅ 正确: 实例化类
 *     const instance = await this.moduleRef.create(DynamicService);
 *     return instance;
 *   }
 * }
 * ```
 */
import { INVALID_CLASS_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 无效类异常类
 *
 * 当 ModuleRef.create() 接收到不可构造的值时抛出此异常。
 *
 * @extends RuntimeException
 *
 * @remarks
 * ModuleRef.create() vs ModuleRef.get() vs ModuleRef.resolve():
 * - create(): 动态创建类的新实例，依赖由 DI 容器解析
 * - get(): 同步获取单例提供者的实例
 * - resolve(): 异步获取任意作用域提供者的实例
 *
 * @example ModuleRef.create() 的使用场景
 * ```typescript
 * import { Injectable, OnModuleInit } from '@nestjs/common';
 * import { ModuleRef } from '@nestjs/core';
 *
 * // 动态创建的服务
 * @Injectable()
 * class WorkerService {
 *   constructor(
 *     private readonly config: ConfigService,
 *     private readonly logger: LoggerService,
 *   ) {}
 *
 *   process() {
 *     this.logger.log('Processing...');
 *   }
 * }
 *
 * // 工厂服务
 * @Injectable()
 * class WorkerFactory implements OnModuleInit {
 *   private workers: WorkerService[] = [];
 *
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async onModuleInit() {
 *     // 动态创建多个 worker 实例
 *     for (let i = 0; i < 5; i++) {
 *       const worker = await this.moduleRef.create(WorkerService);
 *       this.workers.push(worker);
 *     }
 *   }
 *
 *   getWorker(index: number): WorkerService {
 *     return this.workers[index];
 *   }
 * }
 * ```
 *
 * @example 条件性创建服务
 * ```typescript
 * interface Strategy {
 *   execute(): void;
 * }
 *
 * @Injectable()
 * class StrategyA implements Strategy {
 *   execute() { console.log('Strategy A'); }
 * }
 *
 * @Injectable()
 * class StrategyB implements Strategy {
 *   execute() { console.log('Strategy B'); }
 * }
 *
 * @Injectable()
 * class StrategyFactory {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async createStrategy(type: 'A' | 'B'): Promise<Strategy> {
 *     const strategyClass = type === 'A' ? StrategyA : StrategyB;
 *     return this.moduleRef.create(strategyClass);
 *   }
 * }
 * ```
 */
export class InvalidClassException extends RuntimeException {
  /**
   * 创建无效类异常实例
   *
   * @param value - 导致异常的无效值
   *
   * @example
   * ```typescript
   * throw new InvalidClassException('some-string');
   * throw new InvalidClassException(12345);
   * throw new InvalidClassException({ invalid: 'object' });
   * ```
   */
  constructor(value: any) {
    super(INVALID_CLASS_MESSAGE`${value}`);
  }
}
