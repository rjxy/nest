/**
 * @module @nestjs/core/errors/exceptions/unknown-element.exception
 * @description 未知元素异常 - 当请求的提供者不存在时抛出的异常
 *
 * UnknownElementException 在尝试从依赖注入容器中获取一个
 * 不存在的提供者时被抛出。这通常发生在使用 ModuleRef.get()
 * 或 app.get() 方法时。
 *
 * @remarks
 * 常见触发场景：
 * 1. 提供者未在模块的 providers 数组中注册
 * 2. 提供者注册在其他模块但未被导出
 * 3. 使用了错误的注入令牌
 * 4. 模块未被正确导入到当前上下文
 *
 * @example 基本场景
 * ```typescript
 * import { Injectable, Module } from '@nestjs/common';
 *
 * @Injectable()
 * class UserService {}
 *
 * @Module({
 *   providers: [], // UserService 未注册!
 * })
 * class AppModule {}
 *
 * // 运行时
 * const userService = app.get(UserService);
 * // 抛出: UnknownElementException
 * // "Nest could not find UserService element (this provider does not exist in the current context)"
 * ```
 *
 * @example 正确注册提供者
 * ```typescript
 * @Module({
 *   providers: [UserService], // 正确注册
 * })
 * class AppModule {}
 *
 * // 现在可以正常获取
 * const userService = app.get(UserService);
 * ```
 */
import { RuntimeException } from './runtime.exception';

/**
 * 未知元素异常类
 *
 * 当依赖注入容器找不到请求的提供者时抛出此异常。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 调试建议：
 * 1. 检查提供者是否在正确的模块中注册
 * 2. 如果提供者在其他模块中，确保该模块导出了这个提供者
 * 3. 确保使用了正确的注入令牌
 * 4. 检查模块导入链是否正确
 *
 * @example 使用字符串令牌
 * ```typescript
 * // 注册时
 * @Module({
 *   providers: [
 *     {
 *       provide: 'CONFIG_OPTIONS',
 *       useValue: { debug: true },
 *     },
 *   ],
 * })
 * class ConfigModule {}
 *
 * // 获取时 - 必须使用相同的字符串令牌
 * const config = app.get('CONFIG_OPTIONS'); // ✅ 正确
 * const config = app.get('CONFIG'); // ❌ 抛出 UnknownElementException
 * ```
 *
 * @example 使用 Symbol 令牌
 * ```typescript
 * // 定义令牌
 * const DATABASE_CONNECTION = Symbol('DATABASE_CONNECTION');
 *
 * // 注册
 * @Module({
 *   providers: [
 *     {
 *       provide: DATABASE_CONNECTION,
 *       useFactory: () => createConnection(),
 *     },
 *   ],
 *   exports: [DATABASE_CONNECTION],
 * })
 * class DatabaseModule {}
 *
 * // 获取
 * const connection = app.get(DATABASE_CONNECTION);
 * ```
 *
 * @example 跨模块获取提供者
 * ```typescript
 * @Module({
 *   providers: [UserService],
 *   exports: [UserService], // 必须导出!
 * })
 * class UserModule {}
 *
 * @Module({
 *   imports: [UserModule], // 导入包含 UserService 的模块
 * })
 * class AppModule {}
 *
 * // 在 AppModule 上下文中可以获取 UserService
 * const userService = app.select(UserModule).get(UserService);
 * ```
 */
export class UnknownElementException extends RuntimeException {
  /**
   * 创建未知元素异常实例
   *
   * @param name - 未找到的元素名称，可以是字符串或 Symbol
   *
   * @example
   * ```typescript
   * // 类名
   * throw new UnknownElementException('UserService');
   *
   * // Symbol
   * throw new UnknownElementException(Symbol('DATABASE'));
   *
   * // 无名称
   * throw new UnknownElementException();
   * // 消息: "Nest could not find given element..."
   * ```
   */
  constructor(name?: string | symbol) {
    name = name && name.toString();
    super(
      `Nest could not find ${
        name || 'given'
      } element (this provider does not exist in the current context)`,
    );
  }
}
