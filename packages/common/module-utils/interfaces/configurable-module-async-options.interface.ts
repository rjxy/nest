/**
 * @module module-utils/interfaces/configurable-module-async-options
 * @description 可配置模块异步选项接口定义
 *
 * 本文件定义了动态模块异步配置所需的接口，支持多种异步配置方式：
 * - useFactory: 使用工厂函数创建配置
 * - useClass: 使用工厂类创建配置
 * - useExisting: 使用已存在的服务创建配置
 *
 * @example 三种异步配置方式对比
 * ```typescript
 * // ============ 方式1: useFactory ============
 * // 最常用，直接提供工厂函数
 * CacheModule.registerAsync({
 *   imports: [ConfigModule],
 *   useFactory: async (configService: ConfigService) => ({
 *     ttl: configService.get<number>('CACHE_TTL'),
 *     max: configService.get<number>('CACHE_MAX'),
 *   }),
 *   inject: [ConfigService],
 * })
 *
 * // ============ 方式2: useClass ============
 * // 适合复杂配置逻辑，需要独立的工厂类
 * @Injectable()
 * class CacheConfigService {
 *   constructor(private configService: ConfigService) {}
 *
 *   create(): CacheModuleOptions {
 *     return {
 *       ttl: this.configService.get('CACHE_TTL'),
 *       max: 100,
 *     };
 *   }
 * }
 *
 * CacheModule.registerAsync({
 *   useClass: CacheConfigService,  // 会自动实例化
 * })
 *
 * // ============ 方式3: useExisting ============
 * // 复用已存在的服务实例
 * @Injectable()
 * class SharedConfigService {
 *   create(): CacheModuleOptions {
 *     return { ttl: 300 };
 *   }
 * }
 *
 * CacheModule.registerAsync({
 *   imports: [SharedModule],
 *   useExisting: SharedConfigService,  // 使用已存在的实例
 * })
 * ```
 */

import {
  FactoryProvider,
  ModuleMetadata,
  Provider,
  Type,
} from '../../interfaces';
import { DEFAULT_FACTORY_CLASS_METHOD_KEY } from '../constants';

/**
 * 模块选项工厂接口
 *
 * 当使用 useClass 或 useExisting 进行异步配置时，
 * 工厂类必须实现此接口（实现指定的方法）。
 *
 * 方法名由 FactoryClassMethodKey 类型参数决定，默认为 'create'。
 *
 * @publicApi
 *
 * @typeParam ModuleOptions - 模块选项类型
 * @typeParam FactoryClassMethodKey - 工厂方法名类型，默认为 'create'
 *
 * @example 实现工厂接口
 * ```typescript
 * interface CacheModuleOptions {
 *   ttl: number;
 *   max?: number;
 * }
 *
 * // 工厂类需要实现 create 方法（默认方法名）
 * @Injectable()
 * class CacheOptionsFactory
 *   implements ConfigurableModuleOptionsFactory<CacheModuleOptions, 'create'>
 * {
 *   constructor(private configService: ConfigService) {}
 *
 *   // 可以返回同步值或 Promise
 *   create(): CacheModuleOptions {
 *     return {
 *       ttl: this.configService.get<number>('CACHE_TTL') || 300,
 *       max: 100,
 *     };
 *   }
 * }
 *
 * // 或者返回 Promise
 * @Injectable()
 * class AsyncCacheOptionsFactory {
 *   constructor(private configService: ConfigService) {}
 *
 *   async create(): Promise<CacheModuleOptions> {
 *     const remoteConfig = await this.configService.loadRemote();
 *     return {
 *       ttl: remoteConfig.cacheTtl,
 *       max: remoteConfig.cacheMax,
 *     };
 *   }
 * }
 * ```
 *
 * @example 自定义工厂方法名
 * ```typescript
 * // 如果构建器设置了 setFactoryMethodName('createConfig')
 * // 则工厂类需要实现 createConfig 方法
 * @Injectable()
 * class CustomFactory {
 *   createConfig(): ModuleOptions {
 *     return { ... };
 *   }
 * }
 * ```
 */
export type ConfigurableModuleOptionsFactory<
  ModuleOptions,
  FactoryClassMethodKey extends string,
> = Record<
  `${FactoryClassMethodKey}`,
  () => Promise<ModuleOptions> | ModuleOptions
>;

/**
 * 可配置模块异步选项接口
 *
 * 定义了模块异步配置的完整选项结构，支持三种配置方式：
 * 1. useFactory - 使用工厂函数
 * 2. useClass - 使用工厂类（会被实例化）
 * 3. useExisting - 使用已存在的服务实例
 *
 * 这三种方式互斥，只能选择其中一种。
 *
 * @publicApi
 *
 * @typeParam ModuleOptions - 模块选项类型
 * @typeParam FactoryClassMethodKey - 工厂方法名类型，默认为 'create'
 *
 * @example 完整的异步配置示例
 * ```typescript
 * interface DatabaseModuleOptions {
 *   host: string;
 *   port: number;
 *   username: string;
 *   password: string;
 *   database: string;
 * }
 *
 * // 使用 useFactory - 最常用的方式
 * DatabaseModule.forRootAsync({
 *   // 导入依赖模块
 *   imports: [ConfigModule],
 *
 *   // 工厂函数，返回模块配置
 *   useFactory: async (
 *     configService: ConfigService,
 *     secretService: SecretService
 *   ): Promise<DatabaseModuleOptions> => {
 *     // 可以进行异步操作
 *     const password = await secretService.getSecret('DB_PASSWORD');
 *
 *     return {
 *       host: configService.get('DB_HOST'),
 *       port: configService.get<number>('DB_PORT'),
 *       username: configService.get('DB_USER'),
 *       password,
 *       database: configService.get('DB_NAME'),
 *     };
 *   },
 *
 *   // 注入工厂函数所需的依赖
 *   inject: [ConfigService, SecretService],
 * });
 * ```
 *
 * @example 使用 useClass 的场景
 * ```typescript
 * // 当配置逻辑复杂时，可以抽取到独立的类中
 * @Injectable()
 * class DatabaseConfigFactory {
 *   constructor(
 *     private configService: ConfigService,
 *     private secretService: SecretService,
 *   ) {}
 *
 *   async create(): Promise<DatabaseModuleOptions> {
 *     const credentials = await this.loadCredentials();
 *     return {
 *       host: this.configService.get('DB_HOST'),
 *       port: 5432,
 *       ...credentials,
 *     };
 *   }
 *
 *   private async loadCredentials() {
 *     // 复杂的凭证加载逻辑
 *   }
 * }
 *
 * DatabaseModule.forRootAsync({
 *   imports: [ConfigModule, SecretModule],
 *   useClass: DatabaseConfigFactory,
 * });
 * ```
 *
 * @example 使用 useExisting 复用已有服务
 * ```typescript
 * // 当已有服务实现了工厂接口时使用
 * @Injectable()
 * class SharedConfigService {
 *   // 此服务已在其他模块中提供
 *   create(): DatabaseModuleOptions {
 *     return { ... };
 *   }
 * }
 *
 * DatabaseModule.forRootAsync({
 *   imports: [SharedConfigModule],  // SharedConfigService 在此模块中
 *   useExisting: SharedConfigService,  // 复用现有实例，不会创建新实例
 * });
 * ```
 *
 * @example 使用 provideInjectionTokensFrom 传递嵌套依赖
 * ```typescript
 * // 当需要将父模块的提供者传递给嵌套的异步模块时
 * const parentProviders: Provider[] = [
 *   {
 *     provide: 'CONFIG',
 *     useFactory: (env: EnvService) => env.load(),
 *     inject: [EnvService],
 *   },
 *   EnvService,
 * ];
 *
 * DatabaseModule.forRootAsync({
 *   useFactory: (config) => ({ host: config.dbHost }),
 *   inject: ['CONFIG'],
 *   provideInjectionTokensFrom: parentProviders,  // 传递父级提供者
 * });
 * ```
 */
export interface ConfigurableModuleAsyncOptions<
  ModuleOptions,
  FactoryClassMethodKey extends string =
    typeof DEFAULT_FACTORY_CLASS_METHOD_KEY,
> extends Pick<ModuleMetadata, 'imports'> {
  /**
   * 使用已存在的服务实例作为工厂
   *
   * 该服务必须实现相应的工厂接口（实现指定的工厂方法）。
   * 与 useClass 的区别在于，useExisting 不会创建新实例，而是使用已存在的。
   *
   * @example
   * ```typescript
   * // SharedConfigService 必须已经在某个模块中被提供
   * CacheModule.registerAsync({
   *   imports: [SharedModule],
   *   useExisting: SharedConfigService,
   * })
   * ```
   */
  useExisting?: Type<
    ConfigurableModuleOptionsFactory<ModuleOptions, FactoryClassMethodKey>
  >;

  /**
   * 使用工厂类创建配置
   *
   * 指定的类会被实例化并调用其工厂方法来获取配置。
   * 类可以通过构造函数注入其他依赖。
   *
   * @example
   * ```typescript
   * @Injectable()
   * class CacheConfigService {
   *   constructor(private configService: ConfigService) {}
   *
   *   create(): CacheModuleOptions {
   *     return { ttl: this.configService.get('TTL') };
   *   }
   * }
   *
   * CacheModule.registerAsync({
   *   useClass: CacheConfigService,
   * })
   * ```
   */
  useClass?: Type<
    ConfigurableModuleOptionsFactory<ModuleOptions, FactoryClassMethodKey>
  >;

  /**
   * 工厂函数
   *
   * 直接提供一个函数来创建模块配置。
   * 这是最灵活和最常用的异步配置方式。
   *
   * @example
   * ```typescript
   * CacheModule.registerAsync({
   *   useFactory: (config: ConfigService) => ({
   *     ttl: config.get<number>('CACHE_TTL'),
   *   }),
   *   inject: [ConfigService],
   * })
   *
   * // 支持异步操作
   * CacheModule.registerAsync({
   *   useFactory: async (config: ConfigService) => {
   *     await someAsyncSetup();
   *     return { ttl: config.get('CACHE_TTL') };
   *   },
   *   inject: [ConfigService],
   * })
   * ```
   */
  useFactory?: (...args: any[]) => Promise<ModuleOptions> | ModuleOptions;

  /**
   * 工厂函数的依赖注入令牌列表
   *
   * 这里指定的依赖会按顺序注入到 useFactory 函数中。
   * 支持普通令牌和可选依赖。
   *
   * @example
   * ```typescript
   * // 基础用法
   * CacheModule.registerAsync({
   *   useFactory: (config, cache) => ({ ... }),
   *   inject: [ConfigService, CacheManager],
   * })
   *
   * // 使用可选依赖
   * CacheModule.registerAsync({
   *   useFactory: (config, optionalLogger?) => ({ ... }),
   *   inject: [
   *     ConfigService,
   *     { token: Logger, optional: true },  // 可选注入
   *   ],
   * })
   * ```
   */
  inject?: FactoryProvider['inject'];

  /**
   * 父模块的提供者列表
   *
   * 用于向嵌套的异步模块传递依赖。
   * 系统会从这个列表中筛选出 inject 数组所需的提供者（递归查找）。
   *
   * 这在以下场景很有用：
   * - 嵌套模块需要使用父模块中定义的提供者
   * - 需要在模块间传递动态创建的配置
   *
   * @example
   * ```typescript
   * // 父模块定义
   * const parentProviders: Provider[] = [
   *   {
   *     provide: 'DB_CONFIG',
   *     useFactory: (env: EnvService) => env.loadDbConfig(),
   *     inject: [EnvService],
   *   },
   *   EnvService,
   * ];
   *
   * @Module({
   *   imports: [
   *     ChildModule.forRootAsync({
   *       useFactory: (dbConfig) => ({
   *         connectionString: dbConfig.url,
   *       }),
   *       inject: ['DB_CONFIG'],
   *       // 传递父级提供者，这样 ChildModule 就可以访问 DB_CONFIG
   *       provideInjectionTokensFrom: parentProviders,
   *     }),
   *   ],
   *   providers: parentProviders,
   * })
   * export class ParentModule {}
   * ```
   */
  provideInjectionTokensFrom?: Provider[];
}
