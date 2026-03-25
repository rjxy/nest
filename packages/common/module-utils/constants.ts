/**
 * @module module-utils/constants
 * @description 可配置模块构建器使用的常量定义
 *
 * 本文件定义了 ConfigurableModuleBuilder 中使用的所有常量，
 * 包括默认方法名、异步方法后缀、模块ID标识以及异步选项元数据键列表。
 *
 * @example 常量使用示例
 * ```typescript
 * import {
 *   DEFAULT_METHOD_KEY,
 *   DEFAULT_FACTORY_CLASS_METHOD_KEY,
 *   ASYNC_METHOD_SUFFIX
 * } from './constants';
 *
 * // 默认静态方法名为 'register'
 * // 异步方法名为 'registerAsync' (register + Async)
 * // 工厂类方法名为 'create'
 *
 * class MyModule {
 *   static [DEFAULT_METHOD_KEY](options) {
 *     // 即 static register(options)
 *   }
 *
 *   static [`${DEFAULT_METHOD_KEY}${ASYNC_METHOD_SUFFIX}`](options) {
 *     // 即 static registerAsync(options)
 *   }
 * }
 * ```
 */

/**
 * 默认的静态方法名
 *
 * 动态模块的静态配置方法默认名称为 'register'。
 * 可通过 ConfigurableModuleBuilder.setClassMethodName() 自定义。
 *
 * @example
 * ```typescript
 * // 使用默认方法名
 * @Module({})
 * class CacheModule extends ConfigurableModuleClass {
 *   // 自动生成 static register(options) 方法
 * }
 *
 * // 使用模块
 * CacheModule.register({ ttl: 300 })
 * ```
 */
export const DEFAULT_METHOD_KEY = 'register';

/**
 * 默认的工厂类方法名
 *
 * 异步配置时，工厂类需要实现的方法默认名称为 'create'。
 * 可通过 ConfigurableModuleBuilder.setFactoryMethodName() 自定义。
 *
 * @example
 * ```typescript
 * // 工厂类需要实现 create() 方法
 * @Injectable()
 * class CacheOptionsFactory {
 *   create(): CacheModuleOptions {
 *     return { ttl: 300 };
 *   }
 * }
 *
 * // 使用工厂类
 * CacheModule.registerAsync({
 *   useClass: CacheOptionsFactory
 * })
 * ```
 */
export const DEFAULT_FACTORY_CLASS_METHOD_KEY = 'create';

/**
 * 异步方法名后缀
 *
 * 用于生成异步版本的配置方法名。
 * 例如：register -> registerAsync, forRoot -> forRootAsync
 */
export const ASYNC_METHOD_SUFFIX = 'Async';

/**
 * 可配置模块唯一标识的注入令牌
 *
 * 当设置 alwaysTransient: true 时，每次调用静态方法都会生成
 * 一个新的唯一模块实例，此常量用作该唯一ID的提供者令牌。
 *
 * @example
 * ```typescript
 * // 创建始终瞬态的模块
 * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>({
 *   alwaysTransient: true  // 每次调用都生成新的模块实例
 * }).build();
 * ```
 */
export const CONFIGURABLE_MODULE_ID = 'CONFIGURABLE_MODULE_ID';

/**
 * 异步选项的元数据键列表
 *
 * 这些键是 ConfigurableModuleAsyncOptions 接口特有的属性，
 * 在提取用户自定义的额外选项（extras）时需要排除这些键。
 *
 * 包含的键：
 * - useFactory: 工厂函数
 * - useClass: 工厂类
 * - useExisting: 已存在的提供者
 * - inject: 工厂函数的依赖注入
 * - imports: 需要导入的模块
 * - provideInjectionTokensFrom: 父模块提供者列表
 *
 * @example
 * ```typescript
 * // 在异步选项中，以下键会被识别为系统保留键
 * CacheModule.registerAsync({
 *   useFactory: (config) => ({ ttl: config.cacheTtl }),  // 保留键
 *   inject: [ConfigService],                             // 保留键
 *   imports: [ConfigModule],                             // 保留键
 *   isGlobal: true                                       // 用户自定义的 extra
 * });
 * ```
 */
export const ASYNC_OPTIONS_METADATA_KEYS = [
  'useFactory',
  'useClass',
  'useExisting',
  'inject',
  'imports',
  'provideInjectionTokensFrom',
] as const;
