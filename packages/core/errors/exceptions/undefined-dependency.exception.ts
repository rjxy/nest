/**
 * @module @nestjs/core/errors/exceptions/undefined-dependency.exception
 * @description 未定义依赖异常 - 当依赖项无法解析时抛出
 *
 * UndefinedDependencyException 在依赖注入系统无法解析
 * 某个提供者的依赖项时被抛出。这通常是由于依赖项未注册
 * 或配置错误导致的。
 *
 * @remarks
 * 与 UnknownDependenciesException 的区别：
 * - UndefinedDependencyException: 用于特定的未定义依赖场景
 * - UnknownDependenciesException: 更通用的依赖解析错误
 *
 * @example 常见场景
 * ```typescript
 * @Injectable()
 * class UserService {
 *   constructor(
 *     private readonly db: DatabaseService, // 如果未注册，将抛出异常
 *   ) {}
 * }
 *
 * @Module({
 *   providers: [UserService], // 缺少 DatabaseService
 * })
 * class UserModule {}
 * // 抛出: UndefinedDependencyException
 * ```
 *
 * @example 解决方案
 * ```typescript
 * @Module({
 *   providers: [UserService, DatabaseService], // 添加缺失的依赖
 * })
 * class UserModule {}
 *
 * // 或者从其他模块导入
 * @Module({
 *   imports: [DatabaseModule], // DatabaseModule 导出 DatabaseService
 *   providers: [UserService],
 * })
 * class UserModule {}
 * ```
 */
import { InjectorDependencyContext } from '../../injector/injector';
import { Module } from '../../injector/module';
import { UNKNOWN_DEPENDENCIES_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 未定义依赖异常类
 *
 * 当依赖注入容器无法解析特定依赖时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 常见原因：
 * 1. 依赖项未在 providers 中注册
 * 2. 依赖项所在模块未被导入
 * 3. 使用了 import type 而非 import
 * 4. 循环依赖未使用 forwardRef
 *
 * @example 使用自定义令牌
 * ```typescript
 * const DB_CONNECTION = Symbol('DB_CONNECTION');
 *
 * @Injectable()
 * class UserRepository {
 *   constructor(
 *     @Inject(DB_CONNECTION) private connection: Connection,
 *   ) {}
 * }
 *
 * @Module({
 *   providers: [
 *     UserRepository,
 *     {
 *       provide: DB_CONNECTION,
 *       useFactory: () => createConnection(),
 *     },
 *   ],
 * })
 * class DatabaseModule {}
 * ```
 *
 * @example 可选依赖
 * ```typescript
 * import { Optional } from '@nestjs/common';
 *
 * @Injectable()
 * class LoggerService {
 *   constructor(
 *     @Optional() private readonly config?: ConfigService, // 可选依赖
 *   ) {
 *     // 如果 ConfigService 不存在，config 将为 undefined
 *     this.logLevel = config?.get('LOG_LEVEL') || 'info';
 *   }
 * }
 * ```
 *
 * @example 条件性提供
 * ```typescript
 * @Module({
 *   providers: [
 *     UserService,
 *     // 根据环境条件提供不同实现
 *     {
 *       provide: CacheService,
 *       useClass: process.env.USE_REDIS
 *         ? RedisCacheService
 *         : MemoryCacheService,
 *     },
 *   ],
 * })
 * class AppModule {}
 * ```
 */
export class UndefinedDependencyException extends RuntimeException {
  /**
   * 创建未定义依赖异常实例
   *
   * @param type - 无法实例化的类型名称
   * @param undefinedDependencyContext - 依赖上下文信息
   * @param moduleRef - 发生错误的模块引用
   *
   * @example
   * ```typescript
   * throw new UndefinedDependencyException(
   *   'UserService',
   *   { index: 0, name: 'DatabaseService', dependencies: [] },
   *   moduleRef,
   * );
   * ```
   */
  constructor(
    type: string,
    undefinedDependencyContext: InjectorDependencyContext,
    moduleRef?: Module,
  ) {
    super(
      UNKNOWN_DEPENDENCIES_MESSAGE(type, undefinedDependencyContext, moduleRef),
    );
  }
}
