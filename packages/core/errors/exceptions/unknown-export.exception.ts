/**
 * @module @nestjs/core/errors/exceptions/unknown-export.exception
 * @description 未知导出异常 - 当模块导出不存在的提供者时抛出
 *
 * UnknownExportException 在模块尝试导出一个不在其 providers
 * 或 imports 中的提供者/模块时被抛出。
 *
 * @remarks
 * 模块导出规则：
 * - 只能导出在当前模块 providers 中注册的提供者
 * - 只能导出在当前模块 imports 中导入的模块
 * - 导出的提供者/模块必须在当前模块上下文中可用
 *
 * @example 错误用法
 * ```typescript
 * @Injectable()
 * class UserService {}
 *
 * // ❌ 错误: 导出未注册的服务
 * @Module({
 *   providers: [], // UserService 未在此注册
 *   exports: [UserService], // 无法导出
 * })
 * class UserModule {}
 * // 抛出: UnknownExportException
 * // "Nest cannot export a provider/module that is not a part of the
 * //  currently processed module (UserModule)..."
 * ```
 *
 * @example 正确用法
 * ```typescript
 * // ✅ 正确: 先注册再导出
 * @Module({
 *   providers: [UserService],
 *   exports: [UserService],
 * })
 * class UserModule {}
 * ```
 */
import { UNKNOWN_EXPORT_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 未知导出异常类
 *
 * 当模块的 exports 数组中包含不在当前模块上下文中的项时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 导出机制详解：
 * 1. 提供者导出：使导入该模块的其他模块可以注入这些提供者
 * 2. 模块导出：将导入的模块再次导出，形成导出链
 * 3. 字符串/Symbol 令牌导出：导出使用自定义令牌的提供者
 *
 * @example 提供者导出
 * ```typescript
 * @Injectable()
 * class ConfigService {
 *   get(key: string): string { return process.env[key]; }
 * }
 *
 * @Module({
 *   providers: [ConfigService],
 *   exports: [ConfigService], // 导出类
 * })
 * class ConfigModule {}
 *
 * // 导入后可以使用 ConfigService
 * @Module({
 *   imports: [ConfigModule],
 * })
 * class AppModule {}
 * ```
 *
 * @example 使用自定义令牌
 * ```typescript
 * const CONFIG_TOKEN = 'CONFIG_TOKEN';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: CONFIG_TOKEN,
 *       useValue: { apiUrl: 'https://api.example.com' },
 *     },
 *   ],
 *   exports: [CONFIG_TOKEN], // 导出令牌
 * })
 * class ConfigModule {}
 * ```
 *
 * @example 模块转导出
 * ```typescript
 * // 日志模块
 * @Module({
 *   providers: [LoggerService],
 *   exports: [LoggerService],
 * })
 * class LoggingModule {}
 *
 * // 共享模块 - 转导出多个模块
 * @Module({
 *   imports: [LoggingModule, ConfigModule, CacheModule],
 *   exports: [LoggingModule, ConfigModule, CacheModule], // 转导出
 * })
 * class SharedModule {}
 *
 * // 使用共享模块
 * @Module({
 *   imports: [SharedModule], // 可以使用所有转导出的服务
 * })
 * class FeatureModule {}
 * ```
 *
 * @example 动态模块导出
 * ```typescript
 * @Module({})
 * class DatabaseModule {
 *   static forRoot(options: DatabaseOptions): DynamicModule {
 *     return {
 *       module: DatabaseModule,
 *       providers: [
 *         {
 *           provide: 'DATABASE_CONNECTION',
 *           useFactory: () => createConnection(options),
 *         },
 *         DatabaseService,
 *       ],
 *       exports: ['DATABASE_CONNECTION', DatabaseService],
 *     };
 *   }
 * }
 * ```
 */
export class UnknownExportException extends RuntimeException {
  /**
   * 创建未知导出异常实例
   *
   * @param token - 无法导出的令牌（字符串或 Symbol）
   * @param moduleName - 发生错误的模块名称
   *
   * @example
   * ```typescript
   * throw new UnknownExportException('UserService', 'UserModule');
   * throw new UnknownExportException(Symbol('CACHE'), 'CacheModule');
   * ```
   */
  constructor(token: string | symbol, moduleName: string) {
    super(UNKNOWN_EXPORT_MESSAGE(token, moduleName));
  }
}
