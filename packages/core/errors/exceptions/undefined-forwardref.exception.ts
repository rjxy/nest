/**
 * @module @nestjs/core/errors/exceptions/undefined-forwardref.exception
 * @description 未定义前向引用异常 - 当模块循环依赖未正确处理时抛出
 *
 * UndefinedForwardRefException 在模块之间存在循环依赖，
 * 但未使用 forwardRef() 正确处理时被抛出。
 *
 * @remarks
 * 循环依赖发生原因：
 * - 模块 A 导入模块 B，模块 B 又导入模块 A
 * - TypeScript 编译时的模块解析顺序导致某个模块为 undefined
 * - ES6 模块的"死区"问题
 *
 * @example 问题场景
 * ```typescript
 * // user.module.ts
 * import { AuthModule } from './auth.module';
 *
 * @Module({
 *   imports: [AuthModule], // 此时 AuthModule 可能未定义
 * })
 * export class UserModule {}
 *
 * // auth.module.ts
 * import { UserModule } from './user.module';
 *
 * @Module({
 *   imports: [UserModule], // 循环依赖!
 * })
 * export class AuthModule {}
 * // 抛出: UndefinedForwardRefException
 * ```
 *
 * @example 解决方案
 * ```typescript
 * import { forwardRef, Module } from '@nestjs/common';
 *
 * // user.module.ts
 * @Module({
 *   imports: [forwardRef(() => AuthModule)],
 *   exports: [UserService],
 * })
 * export class UserModule {}
 *
 * // auth.module.ts
 * @Module({
 *   imports: [forwardRef(() => UserModule)],
 *   exports: [AuthService],
 * })
 * export class AuthModule {}
 * ```
 */
import { UNDEFINED_FORWARDREF_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';
import { Type } from '@nestjs/common';

/**
 * 未定义前向引用异常类
 *
 * 当模块循环依赖导致某个模块引用为 undefined 时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * forwardRef() 的工作原理：
 * - 将模块引用包装在一个函数中
 * - 延迟模块的解析，直到所有模块都加载完成
 * - 打破循环依赖的"死锁"
 *
 * @example forwardRef 详解
 * ```typescript
 * import { forwardRef } from '@nestjs/common';
 *
 * // forwardRef 返回一个 ForwardReference 对象
 * const ref = forwardRef(() => SomeClass);
 * // ref = { forwardRef: () => SomeClass }
 *
 * // NestJS 内部会在需要时调用 forwardRef 函数获取实际的类
 * ```
 *
 * @example 在服务中使用 forwardRef
 * ```typescript
 * import { forwardRef, Inject, Injectable } from '@nestjs/common';
 *
 * @Injectable()
 * class ServiceA {
 *   constructor(
 *     @Inject(forwardRef(() => ServiceB))
 *     private serviceB: ServiceB,
 *   ) {}
 *
 *   methodA() {
 *     return this.serviceB.methodB();
 *   }
 * }
 *
 * @Injectable()
 * class ServiceB {
 *   constructor(
 *     @Inject(forwardRef(() => ServiceA))
 *     private serviceA: ServiceA,
 *   ) {}
 *
 *   methodB() {
 *     return 'Hello from B';
 *   }
 * }
 * ```
 *
 * @example 避免循环依赖的最佳实践
 * ```typescript
 * // 方案1: 提取公共接口到单独模块
 * @Module({
 *   providers: [CommonService],
 *   exports: [CommonService],
 * })
 * class CommonModule {}
 *
 * @Module({
 *   imports: [CommonModule],
 * })
 * class ModuleA {}
 *
 * @Module({
 *   imports: [CommonModule],
 * })
 * class ModuleB {}
 *
 * // 方案2: 使用事件驱动架构
 * @Injectable()
 * class ServiceA {
 *   constructor(private eventEmitter: EventEmitter2) {}
 *
 *   async doAction() {
 *     this.eventEmitter.emit('action.completed', { data: 'some data' });
 *   }
 * }
 *
 * @Injectable()
 * class ServiceB {
 *   @OnEvent('action.completed')
 *   handleAction(payload: any) {
 *     // 处理事件
 *   }
 * }
 *
 * // 方案3: 使用依赖注入的延迟加载
 * @Injectable()
 * class ServiceA {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async getServiceB() {
 *     // 延迟获取 ServiceB
 *     return this.moduleRef.get(ServiceB, { strict: false });
 *   }
 * }
 * ```
 */
export class UndefinedForwardRefException extends RuntimeException {
  /**
   * 创建未定义前向引用异常实例
   *
   * @param scope - 模块作用域链，显示循环依赖的路径
   *
   * @example
   * ```typescript
   * throw new UndefinedForwardRefException([AppModule, UserModule, AuthModule]);
   * // 消息包含: "Scope [AppModule -> UserModule -> AuthModule]"
   * ```
   */
  constructor(scope: Type<any>[]) {
    super(UNDEFINED_FORWARDREF_MESSAGE(scope));
  }
}
