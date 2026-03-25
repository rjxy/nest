/**
 * @module module-utils/interfaces/configurable-module-host
 * @description 可配置模块宿主接口定义
 *
 * ConfigurableModuleHost 是 ConfigurableModuleBuilder.build() 方法的返回类型。
 * 它包含了创建可配置动态模块所需的所有组件。
 *
 * @example 完整使用流程
 * ```typescript
 * // ============ 步骤1: 定义模块选项 ============
 * interface HttpModuleOptions {
 *   baseUrl: string;
 *   timeout?: number;
 *   headers?: Record<string, string>;
 * }
 *
 * // ============ 步骤2: 使用构建器生成组件 ============
 * const {
 *   ConfigurableModuleClass,  // 模块基类
 *   MODULE_OPTIONS_TOKEN,     // 注入令牌
 *   OPTIONS_TYPE,             // 同步选项类型（用于类型推断）
 *   ASYNC_OPTIONS_TYPE,       // 异步选项类型（用于类型推断）
 * } = new ConfigurableModuleBuilder<HttpModuleOptions>()
 *   .setClassMethodName('forRoot')
 *   .setExtras<{ isGlobal?: boolean }>(
 *     { isGlobal: false },
 *     (def, extras) => ({ ...def, global: extras.isGlobal })
 *   )
 *   .build();
 *
 * // ============ 步骤3: 创建模块类 ============
 * @Module({
 *   providers: [HttpService],
 *   exports: [HttpService],
 * })
 * export class HttpModule extends ConfigurableModuleClass {
 *   // 可选：重写方法添加自定义逻辑
 *   static forRoot(options: typeof OPTIONS_TYPE): DynamicModule {
 *     console.log('Configuring HTTP module with baseUrl:', options.baseUrl);
 *     return super.forRoot(options);
 *   }
 *
 *   static forRootAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
 *     return super.forRootAsync(options);
 *   }
 * }
 *
 * // ============ 步骤4: 导出令牌供其他模块使用 ============
 * export { MODULE_OPTIONS_TOKEN as HTTP_MODULE_OPTIONS };
 *
 * // ============ 步骤5: 在服务中使用配置 ============
 * @Injectable()
 * export class HttpService {
 *   constructor(
 *     @Inject(MODULE_OPTIONS_TOKEN)
 *     private options: HttpModuleOptions
 *   ) {
 *     console.log('HTTP Service initialized with:', options.baseUrl);
 *   }
 *
 *   async get(path: string) {
 *     const url = `${this.options.baseUrl}${path}`;
 *     // 发起 HTTP 请求...
 *   }
 * }
 *
 * // ============ 步骤6: 在应用中使用模块 ============
 * @Module({
 *   imports: [
 *     HttpModule.forRoot({
 *       baseUrl: 'https://api.example.com',
 *       timeout: 5000,
 *       isGlobal: true,
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 */

/* eslint-disable @typescript-eslint/no-empty-object-type */
import { ConfigurableModuleAsyncOptions } from './configurable-module-async-options.interface';
import { ConfigurableModuleCls } from './configurable-module-cls.interface';

/**
 * 可配置模块宿主接口
 *
 * 这是 ConfigurableModuleBuilder.build() 方法的返回类型，
 * 包含构建可配置动态模块所需的所有组件。
 *
 * @publicApi
 *
 * @typeParam ModuleOptions - 模块配置选项类型，默认为 Record<string, unknown>
 * @typeParam MethodKey - 静态方法名类型，默认为 string
 * @typeParam FactoryClassMethodKey - 工厂类方法名类型，默认为 string
 * @typeParam ExtraModuleDefinitionOptions - 额外模块定义选项类型，默认为空对象
 *
 * @example 各组件详解
 * ```typescript
 * const host: ConfigurableModuleHost<MyOptions, 'forRoot', 'create', { isGlobal?: boolean }> = {
 *
 *   // 1. ConfigurableModuleClass - 模块基类
 *   // 你的模块类需要继承它，自动获得 forRoot 和 forRootAsync 静态方法
 *   ConfigurableModuleClass: ...,
 *
 *   // 2. MODULE_OPTIONS_TOKEN - 依赖注入令牌
 *   // 用于在服务中注入配置对象
 *   MODULE_OPTIONS_TOKEN: 'MY_MODULE_OPTIONS', // 或 Symbol
 *
 *   // 3. OPTIONS_TYPE - 同步选项类型代理
 *   // 仅用于 TypeScript 类型推断，不能作为值使用
 *   OPTIONS_TYPE: ... as MyOptions & Partial<{ isGlobal?: boolean }>,
 *
 *   // 4. ASYNC_OPTIONS_TYPE - 异步选项类型代理
 *   // 仅用于 TypeScript 类型推断，不能作为值使用
 *   ASYNC_OPTIONS_TYPE: ... as ConfigurableModuleAsyncOptions<...>,
 * };
 * ```
 */
export interface ConfigurableModuleHost<
  ModuleOptions = Record<string, unknown>,
  MethodKey extends string = string,
  FactoryClassMethodKey extends string = string,
  ExtraModuleDefinitionOptions = {},
> {
  /**
   * 可配置模块基类
   *
   * 你的模块类需要继承这个基类来获得动态配置能力。
   * 基类提供了同步和异步两种静态配置方法。
   *
   * @example 基础用法
   * ```typescript
   * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>()
   *   .build();
   *
   * @Module({
   *   providers: [MyService],
   *   exports: [MyService],
   * })
   * export class MyModule extends ConfigurableModuleClass {
   *   // 自动拥有 register() 和 registerAsync() 方法
   * }
   * ```
   *
   * @example 重写静态方法
   * ```typescript
   * @Module({})
   * export class MyModule extends ConfigurableModuleClass {
   *   // 添加额外逻辑
   *   static register(options: typeof OPTIONS_TYPE): DynamicModule {
   *     validateOptions(options);
   *     return super.register(options);
   *   }
   *
   *   // 添加额外提供者
   *   static forRootAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
   *     const module = super.forRootAsync(options);
   *     module.providers?.push(ExtraProvider);
   *     return module;
   *   }
   * }
   * ```
   */
  ConfigurableModuleClass: ConfigurableModuleCls<
    ModuleOptions,
    MethodKey,
    FactoryClassMethodKey,
    ExtraModuleDefinitionOptions
  >;

  /**
   * 模块选项的注入令牌
   *
   * 用于在模块内部的服务中通过 @Inject() 装饰器获取配置对象。
   * 可以是字符串或 Symbol。
   *
   * @example 在服务中注入配置
   * ```typescript
   * const { MODULE_OPTIONS_TOKEN } = new ConfigurableModuleBuilder<Options>({
   *   moduleName: 'Cache'  // 生成令牌: CACHE_MODULE_OPTIONS
   * }).build();
   *
   * @Injectable()
   * export class CacheService {
   *   constructor(
   *     @Inject(MODULE_OPTIONS_TOKEN)
   *     private readonly options: CacheOptions
   *   ) {
   *     console.log('Cache TTL:', this.options.ttl);
   *   }
   * }
   * ```
   *
   * @example 导出令牌供外部使用
   * ```typescript
   * // cache.module.ts
   * export { MODULE_OPTIONS_TOKEN as CACHE_MODULE_OPTIONS };
   *
   * // 其他模块可以导入使用
   * import { CACHE_MODULE_OPTIONS } from './cache.module';
   * ```
   */
  MODULE_OPTIONS_TOKEN: string | symbol;

  /**
   * 异步选项类型代理
   *
   * 这是一个类型代理对象，仅用于 TypeScript 类型推断。
   * **警告：不能作为运行时值使用，访问其属性会抛出错误。**
   *
   * 主要用途是在重写 xxxAsync 方法时提供正确的参数类型。
   *
   * @example 类型推断用法
   * ```typescript
   * const { ConfigurableModuleClass, ASYNC_OPTIONS_TYPE } =
   *   new ConfigurableModuleBuilder<Options>().build();
   *
   * @Module({})
   * export class MyModule extends ConfigurableModuleClass {
   *   // 使用 typeof ASYNC_OPTIONS_TYPE 获取正确的参数类型
   *   static registerAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
   *     // options 自动推断为：
   *     // ConfigurableModuleAsyncOptions<Options, 'create'>
   *     //   & Partial<ExtraModuleDefinitionOptions>
   *     return super.registerAsync(options);
   *   }
   * }
   * ```
   *
   * @example 错误用法（会抛出异常）
   * ```typescript
   * // 错误！ASYNC_OPTIONS_TYPE 不能作为值使用
   * console.log(ASYNC_OPTIONS_TYPE);  // 抛出 Error
   * const copy = { ...ASYNC_OPTIONS_TYPE };  // 抛出 Error
   * ```
   */
  ASYNC_OPTIONS_TYPE: ConfigurableModuleAsyncOptions<
    ModuleOptions,
    FactoryClassMethodKey
  > &
    Partial<ExtraModuleDefinitionOptions>;

  /**
   * 同步选项类型代理
   *
   * 这是一个类型代理对象，仅用于 TypeScript 类型推断。
   * **警告：不能作为运行时值使用，访问其属性会抛出错误。**
   *
   * 主要用途是在重写同步配置方法时提供正确的参数类型。
   * 类型为：ModuleOptions & Partial<ExtraModuleDefinitionOptions>
   *
   * @example 类型推断用法
   * ```typescript
   * const { ConfigurableModuleClass, OPTIONS_TYPE } =
   *   new ConfigurableModuleBuilder<CacheOptions>()
   *     .setClassMethodName('forRoot')
   *     .setExtras<{ isGlobal?: boolean }>(
   *       { isGlobal: false },
   *       (def, extras) => ({ ...def, global: extras.isGlobal })
   *     )
   *     .build();
   *
   * @Module({})
   * export class CacheModule extends ConfigurableModuleClass {
   *   // 使用 typeof OPTIONS_TYPE 获取正确的参数类型
   *   static forRoot(options: typeof OPTIONS_TYPE): DynamicModule {
   *     // options 类型为：CacheOptions & Partial<{ isGlobal?: boolean }>
   *     // 即：{ ttl: number; max?: number; isGlobal?: boolean; }
   *     console.log('TTL:', options.ttl);
   *     console.log('Global:', options.isGlobal);
   *     return super.forRoot(options);
   *   }
   * }
   * ```
   *
   * @example 类型对比
   * ```typescript
   * // 假设：
   * interface CacheOptions {
   *   ttl: number;
   *   max?: number;
   * }
   *
   * interface Extras {
   *   isGlobal?: boolean;
   * }
   *
   * // 则 OPTIONS_TYPE 的类型为：
   * // {
   * //   ttl: number;
   * //   max?: number;
   * //   isGlobal?: boolean;  // 来自 Extras，变为可选
   * // }
   * ```
   */
  OPTIONS_TYPE: ModuleOptions & Partial<ExtraModuleDefinitionOptions>;
}
