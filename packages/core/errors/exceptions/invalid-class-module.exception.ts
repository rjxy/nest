/**
 * @module @nestjs/core/errors/exceptions/invalid-class-module.exception
 * @description 无效类作为模块异常 - 当非模块类被放入 imports 数组时抛出
 *
 * InvalidClassModuleException 在模块的 imports 数组中发现
 * 被 @Injectable()、@Catch() 或 @Controller() 装饰的类时被抛出。
 * 这些装饰器用于定义提供者和控制器，而不是模块。
 *
 * @remarks
 * 常见错误原因：
 * - 混淆 imports 和 providers 数组的用途
 * - 误将服务类放入 imports 数组
 * - 复制粘贴代码时的错误
 *
 * @example 错误用法
 * ```typescript
 * @Injectable()
 * class UserService {
 *   getUsers() { return []; }
 * }
 *
 * // ❌ 错误: 将 Injectable 类放入 imports 数组
 * @Module({
 *   imports: [UserService], // 应该放在 providers 中!
 * })
 * class AppModule {}
 * // 抛出: InvalidClassModuleException
 * // "Classes annotated with @Injectable(), @Catch(), and @Controller()
 * //  decorators must not appear in the "imports" array of a module."
 * ```
 *
 * @example 正确用法
 * ```typescript
 * // ✅ 正确: 服务类放在 providers 数组
 * @Module({
 *   providers: [UserService],
 * })
 * class UserModule {}
 *
 * // ✅ 正确: 模块类放在 imports 数组
 * @Module({
 *   imports: [UserModule],
 * })
 * class AppModule {}
 * ```
 */
import { USING_INVALID_CLASS_AS_A_MODULE_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 无效类作为模块异常类
 *
 * 当在模块的 imports 数组中发现提供者或控制器类时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 数组用途说明：
 * - imports: 只能放 @Module() 装饰的类或动态模块
 * - providers: 放 @Injectable() 装饰的服务类
 * - controllers: 放 @Controller() 装饰的控制器类
 * - exports: 放需要对外暴露的提供者或模块
 *
 * @example 模块结构正确示例
 * ```typescript
 * // 服务
 * @Injectable()
 * class UserService {}
 *
 * // 控制器
 * @Controller('users')
 * class UserController {}
 *
 * // 异常过滤器
 * @Catch(HttpException)
 * class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {}
 * }
 *
 * // 用户模块
 * @Module({
 *   providers: [UserService, HttpExceptionFilter], // Injectable 和 Catch 类
 *   controllers: [UserController], // Controller 类
 *   exports: [UserService],
 * })
 * class UserModule {}
 *
 * // 根模块
 * @Module({
 *   imports: [UserModule], // 只放 Module 类
 * })
 * class AppModule {}
 * ```
 *
 * @example 使用 forwardRef 时的注意事项
 * ```typescript
 * // forwardRef 包装的也必须是模块类
 * @Module({
 *   imports: [
 *     forwardRef(() => AuthModule), // ✅ 正确: 模块类
 *     forwardRef(() => UserService), // ❌ 错误: 服务类
 *   ],
 * })
 * class AppModule {}
 * ```
 */
export class InvalidClassModuleException extends RuntimeException {
  /**
   * 创建无效类作为模块异常实例
   *
   * @param metatypeUsedAsAModule - 被错误使用的类
   * @param scope - 模块作用域链
   *
   * @example
   * ```typescript
   * throw new InvalidClassModuleException(UserService, [AppModule]);
   * ```
   */
  constructor(metatypeUsedAsAModule: any, scope: any[]) {
    super(
      USING_INVALID_CLASS_AS_A_MODULE_MESSAGE(metatypeUsedAsAModule, scope),
    );
  }
}
