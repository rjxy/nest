/**
 * @module @nestjs/core/errors/exceptions/circular-dependency.exception
 * @description 循环依赖异常 - 当检测到循环引用时抛出的异常
 *
 * CircularDependencyException 在 NestJS 依赖注入系统检测到
 * 循环依赖时被抛出。循环依赖是指两个或多个模块/提供者相互依赖，
 * 形成一个闭环。
 *
 * @remarks
 * 循环依赖的常见场景：
 * 1. 模块 A 导入模块 B，模块 B 又导入模块 A
 * 2. 服务 A 注入服务 B，服务 B 又注入服务 A
 * 3. 工厂提供者之间的相互调用
 *
 * @example 循环依赖问题示例
 * ```typescript
 * // ❌ 错误: 直接循环依赖
 * @Injectable()
 * class ServiceA {
 *   constructor(private serviceB: ServiceB) {}
 * }
 *
 * @Injectable()
 * class ServiceB {
 *   constructor(private serviceA: ServiceA) {} // 循环!
 * }
 * ```
 *
 * @example 解决循环依赖 - 使用 forwardRef
 * ```typescript
 * import { forwardRef, Inject, Injectable } from '@nestjs/common';
 *
 * // ✅ 正确: 使用 forwardRef 解决循环依赖
 * @Injectable()
 * class ServiceA {
 *   constructor(
 *     @Inject(forwardRef(() => ServiceB))
 *     private serviceB: ServiceB,
 *   ) {}
 * }
 *
 * @Injectable()
 * class ServiceB {
 *   constructor(
 *     @Inject(forwardRef(() => ServiceA))
 *     private serviceA: ServiceA,
 *   ) {}
 * }
 * ```
 *
 * @example 模块级别的循环依赖
 * ```typescript
 * // ❌ 错误: 模块循环导入
 * @Module({
 *   imports: [ModuleB],
 *   exports: [ServiceA],
 * })
 * class ModuleA {}
 *
 * @Module({
 *   imports: [ModuleA], // 循环!
 *   exports: [ServiceB],
 * })
 * class ModuleB {}
 *
 * // ✅ 正确: 使用 forwardRef
 * @Module({
 *   imports: [forwardRef(() => ModuleB)],
 *   exports: [ServiceA],
 * })
 * class ModuleA {}
 *
 * @Module({
 *   imports: [forwardRef(() => ModuleA)],
 *   exports: [ServiceB],
 * })
 * class ModuleB {}
 * ```
 */
import { RuntimeException } from './runtime.exception';

/**
 * 循环依赖异常类
 *
 * 当 NestJS 依赖注入系统检测到循环引用时抛出此异常。
 * 异常消息包含问题发生的上下文和解决建议。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 注意事项：
 * - 工厂提供者（useFactory）之间的循环依赖无法通过 forwardRef 解决
 * - 建议重新设计架构以避免循环依赖
 * - 可以考虑使用事件驱动模式来解耦强耦合的服务
 *
 * @example 捕获循环依赖异常
 * ```typescript
 * import { CircularDependencyException } from '@nestjs/core/errors/exceptions';
 *
 * try {
 *   await NestFactory.create(AppModule);
 * } catch (error) {
 *   if (error instanceof CircularDependencyException) {
 *     console.error('检测到循环依赖:');
 *     console.error(error.message);
 *     console.error('请使用 forwardRef() 解决此问题');
 *   }
 * }
 * ```
 *
 * @example 重构避免循环依赖
 * ```typescript
 * // 原始设计（有循环依赖）
 * // ServiceA -> ServiceB -> ServiceA
 *
 * // 重构方案1: 提取公共逻辑到第三个服务
 * @Injectable()
 * class CommonService {
 *   sharedMethod() { }
 * }
 *
 * @Injectable()
 * class ServiceA {
 *   constructor(private common: CommonService) {}
 * }
 *
 * @Injectable()
 * class ServiceB {
 *   constructor(private common: CommonService) {}
 * }
 *
 * // 重构方案2: 使用事件驱动
 * @Injectable()
 * class ServiceA {
 *   constructor(private eventEmitter: EventEmitter2) {}
 *
 *   doSomething() {
 *     this.eventEmitter.emit('serviceA.action', data);
 *   }
 * }
 *
 * @Injectable()
 * class ServiceB {
 *   @OnEvent('serviceA.action')
 *   handleServiceAAction(data: any) {
 *     // 处理事件
 *   }
 * }
 * ```
 */
export class CircularDependencyException extends RuntimeException {
  /**
   * 创建循环依赖异常实例
   *
   * @param context - 可选的上下文信息，指明循环依赖发生的位置
   *
   * @example
   * ```typescript
   * // 无上下文
   * throw new CircularDependencyException();
   * // 消息: "A circular dependency has been detected..."
   *
   * // 带上下文
   * throw new CircularDependencyException('UserModule');
   * // 消息: "A circular dependency has been detected inside UserModule..."
   * ```
   */
  constructor(context?: string) {
    const ctx = context ? ` inside ${context}` : ``;
    super(
      `A circular dependency has been detected${ctx}. Please, make sure that each side of a bidirectional relationships are decorated with "forwardRef()". Note that circular relationships between custom providers (e.g., factories) are not supported since functions cannot be called more than once.`,
    );
  }
}
