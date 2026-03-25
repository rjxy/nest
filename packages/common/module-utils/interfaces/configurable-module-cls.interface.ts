/**
 * @module module-utils/interfaces/configurable-module-cls
 * @description 可配置模块类类型定义
 *
 * 本文件定义了 ConfigurableModuleCls 类型，它描述了一个可配置动态模块的基类结构。
 * 由 ConfigurableModuleBuilder.build() 生成的 ConfigurableModuleClass 就是这个类型。
 *
 * 这个类型定义确保：
 * 1. 模块类可以被实例化（用于 DI 容器）
 * 2. 模块类具有同步配置静态方法（如 register、forRoot）
 * 3. 模块类具有异步配置静态方法（如 registerAsync、forRootAsync）
 *
 * @example 类型结构说明
 * ```typescript
 * // ConfigurableModuleCls<Options, 'forRoot', 'create', { isGlobal?: boolean }>
 * // 等价于以下类型：
 * type Example = {
 *   new (): any;  // 可实例化
 *
 *   // 同步配置方法
 *   forRoot(options: Options & Partial<{ isGlobal?: boolean }>): DynamicModule;
 *
 *   // 异步配置方法（自动添加 Async 后缀）
 *   forRootAsync(
 *     options: ConfigurableModuleAsyncOptions<Options, 'create'> &
 *       Partial<{ isGlobal?: boolean }>
 *   ): DynamicModule;
 * }
 * ```
 *
 * @example 实际使用示例
 * ```typescript
 * // 1. 使用构建器创建模块类
 * const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
 *   new ConfigurableModuleBuilder<CacheOptions>()
 *     .setClassMethodName('forRoot')
 *     .setExtras<{ isGlobal?: boolean }>(
 *       { isGlobal: false },
 *       (def, extras) => ({ ...def, global: extras.isGlobal })
 *     )
 *     .build();
 *
 * // 2. 继承 ConfigurableModuleClass
 * // ConfigurableModuleClass 的类型就是 ConfigurableModuleCls
 * @Module({
 *   providers: [CacheService],
 *   exports: [CacheService],
 * })
 * export class CacheModule extends ConfigurableModuleClass {
 *   // 可以重写静态方法添加额外逻辑
 *   static forRoot(options: CacheOptions & { isGlobal?: boolean }): DynamicModule {
 *     console.log('Initializing cache with TTL:', options.ttl);
 *     return super.forRoot(options);
 *   }
 * }
 *
 * // 3. 使用模块
 * @Module({
 *   imports: [
 *     // 同步配置 - 调用 forRoot 方法
 *     CacheModule.forRoot({
 *       ttl: 300,
 *       max: 1000,
 *       isGlobal: true,
 *     }),
 *
 *     // 异步配置 - 调用 forRootAsync 方法
 *     CacheModule.forRootAsync({
 *       imports: [ConfigModule],
 *       useFactory: (config: ConfigService) => ({
 *         ttl: config.get('CACHE_TTL'),
 *         max: config.get('CACHE_MAX'),
 *       }),
 *       inject: [ConfigService],
 *       isGlobal: true,
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 */

/* eslint-disable @typescript-eslint/no-empty-object-type */
import { DynamicModule } from '../../interfaces';
import {
  DEFAULT_FACTORY_CLASS_METHOD_KEY,
  DEFAULT_METHOD_KEY,
} from '../constants';
import { ConfigurableModuleAsyncOptions } from './configurable-module-async-options.interface';

/**
 * 可配置模块类类型
 *
 * 描述了一个可配置 NestJS 动态模块的蓝图/原型。
 * 这个类型提供了构造动态模块的静态方法，方法名可通过类型参数控制。
 *
 * @publicApi
 *
 * @typeParam ModuleOptions - 模块配置选项的类型
 * @typeParam MethodKey - 静态方法名，默认为 'register'
 * @typeParam FactoryClassMethodKey - 工厂类方法名，默认为 'create'
 * @typeParam ExtraModuleDefinitionOptions - 额外的模块定义选项，如 { isGlobal?: boolean }
 *
 * @example 类型组成解析
 * ```typescript
 * // ConfigurableModuleCls 由三部分组成：
 *
 * // 1. 构造函数签名 - 确保类可以被实例化
 * { new (): any }
 *
 * // 2. 同步配置方法
 * // 方法名由 MethodKey 决定，参数类型为 ModuleOptions & Partial<ExtraOptions>
 * Record<`${MethodKey}`, (options: ModuleOptions & Partial<ExtraOptions>) => DynamicModule>
 *
 * // 3. 异步配置方法
 * // 方法名为 MethodKey + 'Async'，参数类型为异步选项 & Partial<ExtraOptions>
 * Record<`${MethodKey}Async`, (options: AsyncOptions & Partial<ExtraOptions>) => DynamicModule>
 * ```
 *
 * @example 不同方法名的配置
 * ```typescript
 * // 使用 'forRoot' 方法名
 * type ForRootModule = ConfigurableModuleCls<Options, 'forRoot'>;
 * // 生成: forRoot(options) 和 forRootAsync(options)
 *
 * // 使用 'forFeature' 方法名
 * type ForFeatureModule = ConfigurableModuleCls<Options, 'forFeature'>;
 * // 生成: forFeature(options) 和 forFeatureAsync(options)
 *
 * // 使用 'configure' 方法名
 * type ConfigureModule = ConfigurableModuleCls<Options, 'configure'>;
 * // 生成: configure(options) 和 configureAsync(options)
 * ```
 *
 * @example 使用额外选项
 * ```typescript
 * interface MyOptions {
 *   timeout: number;
 * }
 *
 * interface ExtraOptions {
 *   isGlobal?: boolean;
 *   controllers?: Type[];
 * }
 *
 * type MyModuleCls = ConfigurableModuleCls<MyOptions, 'register', 'create', ExtraOptions>;
 *
 * // 现在静态方法接受合并后的选项：
 * // register({ timeout: 3000, isGlobal: true, controllers: [...] })
 * ```
 */
export type ConfigurableModuleCls<
  ModuleOptions,
  MethodKey extends string = typeof DEFAULT_METHOD_KEY,
  FactoryClassMethodKey extends string =
    typeof DEFAULT_FACTORY_CLASS_METHOD_KEY,
  ExtraModuleDefinitionOptions = {},
> = {
  /**
   * 构造函数签名
   *
   * 确保类可以被 NestJS 的依赖注入容器实例化。
   */
  new (): any;
} & Record<
  /**
   * 同步配置方法
   *
   * 方法名由 MethodKey 类型参数决定（如 'register', 'forRoot'）。
   * 接收模块选项（核心选项 + 额外选项的可选部分）并返回动态模块定义。
   */
  `${MethodKey}`,
  (
    options: ModuleOptions & Partial<ExtraModuleDefinitionOptions>,
  ) => DynamicModule
> &
  Record<
    /**
     * 异步配置方法
     *
     * 方法名为 MethodKey + 'Async'（如 'registerAsync', 'forRootAsync'）。
     * 接收异步配置选项并返回动态模块定义。
     */
    `${MethodKey}Async`,
    (
      options: ConfigurableModuleAsyncOptions<
        ModuleOptions,
        FactoryClassMethodKey
      > &
        Partial<ExtraModuleDefinitionOptions>,
    ) => DynamicModule
  >;
