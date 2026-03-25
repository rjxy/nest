/**
 * @module @nestjs/core/errors/exceptions/unknown-dependencies.exception
 * @description 未知依赖异常 - 当无法解析类的依赖项时抛出
 *
 * UnknownDependenciesException 是 NestJS 依赖注入系统中最常见的异常之一。
 * 当容器无法解析某个提供者的一个或多个依赖项时抛出此异常。
 *
 * @remarks
 * 此异常包含丰富的上下文信息：
 * - type: 无法实例化的类型
 * - context: 依赖上下文（索引、名称、依赖列表）
 * - moduleRef: 发生错误的模块
 * - metadata: 额外的元数据（模块 ID）
 *
 * @example 典型错误场景
 * ```typescript
 * @Injectable()
 * class OrderService {
 *   constructor(
 *     private userService: UserService,    // 索引 0
 *     private paymentService: PaymentService, // 索引 1 - 未注册!
 *     private shippingService: ShippingService, // 索引 2
 *   ) {}
 * }
 *
 * @Module({
 *   providers: [OrderService, UserService, ShippingService],
 *   // 缺少 PaymentService!
 * })
 * class OrderModule {}
 *
 * // 错误消息:
 * // Nest can't resolve dependencies of the OrderService (UserService, ?, ShippingService).
 * // Please make sure that the argument PaymentService at index [1]
 * // is available in the OrderModule module.
 * ```
 */
import { InjectorDependencyContext } from '../../injector/injector';
import { Module } from '../../injector/module';
import { UNKNOWN_DEPENDENCIES_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 未知依赖异常类
 *
 * 当依赖注入容器无法解析类的依赖项时抛出。
 * 此异常提供详细的调试信息，帮助开发者定位问题。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 常见原因及解决方案：
 *
 * 1. 依赖未注册
 *    - 解决：将依赖添加到模块的 providers 数组
 *
 * 2. 依赖在其他模块但未导出
 *    - 解决：在源模块中导出，在当前模块中导入
 *
 * 3. 使用 import type
 *    - 解决：使用 import 而非 import type
 *
 * 4. 循环依赖
 *    - 解决：使用 forwardRef()
 *
 * @example 调试技巧
 * ```typescript
 * // 错误消息中的 ? 表示有问题的依赖
 * // Nest can't resolve dependencies of the UserController (UserService, ?, LoggerService)
 * //                                                                      ^
 * //                                                     索引 [1] 的依赖有问题
 *
 * // 检查构造函数的第 2 个参数（索引从 0 开始）
 * @Controller('users')
 * class UserController {
 *   constructor(
 *     private userService: UserService,     // [0] ✓
 *     private authService: AuthService,     // [1] ? <- 问题在这里
 *     private loggerService: LoggerService, // [2] ✓
 *   ) {}
 * }
 * ```
 *
 * @example 解决方案1: 注册提供者
 * ```typescript
 * @Module({
 *   providers: [
 *     UserController,
 *     UserService,
 *     AuthService,     // 添加缺失的服务
 *     LoggerService,
 *   ],
 * })
 * class UserModule {}
 * ```
 *
 * @example 解决方案2: 导入包含服务的模块
 * ```typescript
 * @Module({
 *   providers: [AuthService],
 *   exports: [AuthService], // 确保导出
 * })
 * class AuthModule {}
 *
 * @Module({
 *   imports: [AuthModule], // 导入 AuthModule
 *   controllers: [UserController],
 *   providers: [UserService, LoggerService],
 * })
 * class UserModule {}
 * ```
 *
 * @example 解决方案3: 修复 import type
 * ```typescript
 * // ❌ 错误: import type 在运行时不存在
 * import type { AuthService } from './auth.service';
 *
 * // ✅ 正确: 使用普通 import
 * import { AuthService } from './auth.service';
 * ```
 *
 * @example 使用 @Optional() 处理可选依赖
 * ```typescript
 * import { Optional, Injectable } from '@nestjs/common';
 *
 * @Injectable()
 * class UserService {
 *   constructor(
 *     @Optional() private readonly cacheService?: CacheService,
 *   ) {
 *     // cacheService 可以为 undefined
 *   }
 * }
 * ```
 */
export class UnknownDependenciesException extends RuntimeException {
  /**
   * 发生错误的模块引用（只包含 ID）
   */
  public readonly moduleRef: { id: string } | undefined;

  /**
   * 创建未知依赖异常实例
   *
   * @param type - 无法实例化的类型名称或 Symbol
   * @param context - 依赖上下文信息
   * @param moduleRef - 发生错误的模块引用
   * @param metadata - 额外的元数据信息
   *
   * @example
   * ```typescript
   * throw new UnknownDependenciesException(
   *   'UserService',
   *   {
   *     index: 1,
   *     name: 'DatabaseService',
   *     dependencies: [LoggerService, undefined, ConfigService],
   *     key: undefined,
   *   },
   *   moduleRef,
   *   { id: 'module-uuid' },
   * );
   * ```
   */
  constructor(
    public readonly type: string | symbol,
    public readonly context: InjectorDependencyContext,
    moduleRef?: Module,
    public readonly metadata?: { id: string },
  ) {
    super(UNKNOWN_DEPENDENCIES_MESSAGE(type, context, moduleRef));
    this.moduleRef = moduleRef && { id: moduleRef.id };
  }
}
