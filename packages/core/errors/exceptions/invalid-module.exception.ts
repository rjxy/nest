/**
 * @module @nestjs/core/errors/exceptions/invalid-module.exception
 * @description 无效模块异常 - 当 imports 数组包含无效值时抛出
 *
 * InvalidModuleException 在模块的 imports 数组中包含
 * 非模块类型的值（如字符串、数字等）时被抛出。
 *
 * @remarks
 * imports 数组只能包含：
 * - @Module() 装饰的类
 * - 动态模块（DynamicModule）
 * - forwardRef(() => Module) 包装的模块
 *
 * @example 错误用法
 * ```typescript
 * // ❌ 错误: imports 包含非模块值
 * @Module({
 *   imports: [
 *     'some-string',     // 字符串
 *     123,               // 数字
 *     { key: 'value' },  // 普通对象
 *   ],
 * })
 * class AppModule {}
 * // 抛出: InvalidModuleException
 * // "Nest cannot create the AppModule instance.
 * //  Received an unexpected value at index [0] of the AppModule "imports" array."
 * ```
 *
 * @example 正确用法
 * ```typescript
 * // ✅ 正确: 只使用模块类
 * @Module({
 *   imports: [
 *     UserModule,
 *     ConfigModule.forRoot(),  // 动态模块
 *     forwardRef(() => AuthModule),  // 前向引用
 *   ],
 * })
 * class AppModule {}
 * ```
 */
import { INVALID_MODULE_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 无效模块异常类
 *
 * 当模块的 imports 数组包含无效值时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 调试建议：
 * 1. 检查错误消息中提到的索引位置
 * 2. 确认该位置的导入是一个有效的模块
 * 3. 检查是否存在拼写错误或导入路径错误
 *
 * @example 静态模块
 * ```typescript
 * // 静态模块定义
 * @Module({
 *   providers: [UserService],
 *   exports: [UserService],
 * })
 * class UserModule {}
 *
 * // 导入静态模块
 * @Module({
 *   imports: [UserModule],
 * })
 * class AppModule {}
 * ```
 *
 * @example 动态模块
 * ```typescript
 * // 动态模块定义
 * @Module({})
 * class ConfigModule {
 *   static forRoot(options: ConfigOptions): DynamicModule {
 *     return {
 *       module: ConfigModule,
 *       providers: [
 *         {
 *           provide: CONFIG_OPTIONS,
 *           useValue: options,
 *         },
 *         ConfigService,
 *       ],
 *       exports: [ConfigService],
 *     };
 *   }
 * }
 *
 * // 导入动态模块
 * @Module({
 *   imports: [
 *     ConfigModule.forRoot({
 *       envFilePath: '.env',
 *     }),
 *   ],
 * })
 * class AppModule {}
 * ```
 *
 * @example 异步动态模块
 * ```typescript
 * @Module({})
 * class DatabaseModule {
 *   static forRootAsync(options: DatabaseAsyncOptions): DynamicModule {
 *     return {
 *       module: DatabaseModule,
 *       imports: options.imports || [],
 *       providers: [
 *         {
 *           provide: DATABASE_OPTIONS,
 *           useFactory: options.useFactory,
 *           inject: options.inject || [],
 *         },
 *         DatabaseService,
 *       ],
 *       exports: [DatabaseService],
 *     };
 *   }
 * }
 *
 * // 使用异步配置
 * @Module({
 *   imports: [
 *     ConfigModule,
 *     DatabaseModule.forRootAsync({
 *       imports: [ConfigModule],
 *       useFactory: (config: ConfigService) => ({
 *         host: config.get('DB_HOST'),
 *         port: config.get('DB_PORT'),
 *       }),
 *       inject: [ConfigService],
 *     }),
 *   ],
 * })
 * class AppModule {}
 * ```
 */
export class InvalidModuleException extends RuntimeException {
  /**
   * 创建无效模块异常实例
   *
   * @param parentModule - 包含无效导入的父模块
   * @param index - 无效值在 imports 数组中的索引
   * @param scope - 模块作用域链
   *
   * @example
   * ```typescript
   * throw new InvalidModuleException(AppModule, 0, [RootModule, AppModule]);
   * ```
   */
  constructor(parentModule: any, index: number, scope: any[]) {
    super(INVALID_MODULE_MESSAGE(parentModule, index, scope));
  }
}
