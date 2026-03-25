/**
 * @module module-utils/configurable-module.builder
 * @description 可配置模块构建器
 *
 * ConfigurableModuleBuilder 是 NestJS 提供的一个强大工具，
 * 用于简化动态模块的创建过程，减少样板代码。
 *
 * 动态模块是指可以在运行时接收配置参数的模块，
 * 例如数据库模块需要连接字符串、缓存模块需要TTL配置等。
 *
 * @example 基础用法
 * ```typescript
 * // 1. 定义模块选项接口
 * interface CacheModuleOptions {
 *   ttl: number;        // 缓存过期时间（秒）
 *   max?: number;       // 最大缓存条目数
 *   isGlobal?: boolean; // 是否全局模块
 * }
 *
 * // 2. 创建构建器并生成模块组件
 * const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
 *   new ConfigurableModuleBuilder<CacheModuleOptions>()
 *     .setClassMethodName('forRoot')      // 设置方法名为 forRoot
 *     .build();
 *
 * // 3. 创建模块类
 * @Module({
 *   providers: [CacheService],
 *   exports: [CacheService],
 * })
 * export class CacheModule extends ConfigurableModuleClass {}
 *
 * // 4. 在服务中注入配置
 * @Injectable()
 * export class CacheService {
 *   constructor(@Inject(MODULE_OPTIONS_TOKEN) private options: CacheModuleOptions) {
 *     console.log('TTL:', options.ttl);
 *   }
 * }
 *
 * // 5. 使用模块
 * @Module({
 *   imports: [
 *     // 同步配置
 *     CacheModule.forRoot({ ttl: 300, max: 100 }),
 *
 *     // 异步配置（自动生成 forRootAsync 方法）
 *     CacheModule.forRootAsync({
 *       imports: [ConfigModule],
 *       useFactory: (config: ConfigService) => ({
 *         ttl: config.get('CACHE_TTL'),
 *         max: config.get('CACHE_MAX'),
 *       }),
 *       inject: [ConfigService],
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example 使用额外选项 (extras)
 * ```typescript
 * // extras 允许模块接收额外的配置，如 isGlobal
 * const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
 *   new ConfigurableModuleBuilder<CacheModuleOptions>()
 *     .setExtras<{ isGlobal?: boolean }>(
 *       { isGlobal: false },  // 默认值
 *       (definition, extras) => ({
 *         ...definition,
 *         global: extras.isGlobal,  // 将 isGlobal 映射到模块定义的 global 属性
 *       })
 *     )
 *     .build();
 *
 * // 使用时可以传入 isGlobal
 * CacheModule.forRoot({ ttl: 300, isGlobal: true })
 * ```
 *
 * @example 使用工厂类
 * ```typescript
 * // 定义工厂类接口
 * interface CacheOptionsFactory {
 *   create(): CacheModuleOptions | Promise<CacheModuleOptions>;
 * }
 *
 * // 实现工厂类
 * @Injectable()
 * class CacheConfigFactory implements CacheOptionsFactory {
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
 * // 使用工厂类配置模块
 * CacheModule.forRootAsync({
 *   useClass: CacheConfigFactory,
 * })
 * ```
 */

/* eslint-disable @typescript-eslint/no-empty-object-type */
import { DynamicModule, Provider } from '../interfaces';
import { Logger } from '../services/logger.service';
import { randomStringGenerator } from '../utils/random-string-generator.util';
import {
  ASYNC_METHOD_SUFFIX,
  ASYNC_OPTIONS_METADATA_KEYS,
  CONFIGURABLE_MODULE_ID,
  DEFAULT_FACTORY_CLASS_METHOD_KEY,
  DEFAULT_METHOD_KEY,
} from './constants';
import {
  ConfigurableModuleAsyncOptions,
  ConfigurableModuleCls,
  ConfigurableModuleHost,
  ConfigurableModuleOptionsFactory,
} from './interfaces';
import { generateOptionsInjectionToken, getInjectionProviders } from './utils';

/**
 * 可配置模块构建器选项接口
 *
 * 用于配置 ConfigurableModuleBuilder 的行为。
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 使用 moduleName 生成更具描述性的令牌
 * new ConfigurableModuleBuilder<Options>({
 *   moduleName: 'Cache'  // 生成令牌: CACHE_MODULE_OPTIONS
 * }).build();
 *
 * // 使用自定义令牌
 * new ConfigurableModuleBuilder<Options>({
 *   optionsInjectionToken: Symbol('MY_OPTIONS')
 * }).build();
 *
 * // 创建始终瞬态的模块
 * new ConfigurableModuleBuilder<Options>({
 *   alwaysTransient: true
 * }).build();
 * ```
 */
export interface ConfigurableModuleBuilderOptions {
  /**
   * 指定模块选项提供者使用的注入令牌
   *
   * 如果不指定，将自动生成一个 UUID 格式的令牌。
   * 可以是字符串或 Symbol。
   *
   * @example
   * ```typescript
   * // 使用字符串令牌
   * { optionsInjectionToken: 'MY_MODULE_OPTIONS' }
   *
   * // 使用 Symbol 令牌
   * { optionsInjectionToken: Symbol('MY_MODULE_OPTIONS') }
   * ```
   */
  optionsInjectionToken?: string | symbol;

  /**
   * 模块名称，用于生成更具描述性的提供者令牌
   *
   * 如果指定 moduleName，将自动生成格式为 "{MODULE_NAME}_MODULE_OPTIONS" 的令牌。
   * 例如：moduleName: "Cache" -> CACHE_MODULE_OPTIONS
   *
   * @example
   * ```typescript
   * // 生成 CACHE_MODULE_OPTIONS 令牌
   * { moduleName: 'Cache' }
   *
   * // 生成 HTTP_CLIENT_MODULE_OPTIONS 令牌
   * { moduleName: 'HttpClient' }
   * ```
   */
  moduleName?: string;

  /**
   * 是否始终创建瞬态模块
   *
   * 当设置为 true 时，每次调用静态方法构造动态模块都会创建一个新的唯一模块实例，
   * 无论传入的参数是否相同。这对于需要多个独立实例的场景很有用。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 允许在同一应用中注册多个独立的模块实例
   * @Module({
   *   imports: [
   *     CacheModule.register({ ttl: 300, name: 'primary' }),
   *     CacheModule.register({ ttl: 600, name: 'secondary' }),
   *   ],
   * })
   * export class AppModule {}
   * ```
   */
  alwaysTransient?: boolean;
}

/**
 * 可配置模块构建器
 *
 * 这是一个工厂类，用于创建可配置的动态模块，大幅减少动态模块的样板代码。
 *
 * 主要功能：
 * 1. 自动生成同步配置方法（如 register、forRoot）
 * 2. 自动生成异步配置方法（如 registerAsync、forRootAsync）
 * 3. 自动创建和管理模块选项的提供者
 * 4. 支持工厂函数、工厂类等多种异步配置方式
 * 5. 支持额外选项（extras）扩展模块定义
 *
 * @publicApi
 *
 * @typeParam ModuleOptions - 模块选项的类型
 * @typeParam StaticMethodKey - 静态方法名类型，默认为 'register'
 * @typeParam FactoryClassMethodKey - 工厂类方法名类型，默认为 'create'
 * @typeParam ExtraModuleDefinitionOptions - 额外模块定义选项类型
 *
 * @example 完整使用流程
 * ```typescript
 * // ============ 步骤1: 定义模块选项 ============
 * interface DatabaseModuleOptions {
 *   host: string;
 *   port: number;
 *   username: string;
 *   password: string;
 *   database: string;
 * }
 *
 * // ============ 步骤2: 创建构建器并配置 ============
 * const {
 *   ConfigurableModuleClass,  // 基类，模块需要继承它
 *   MODULE_OPTIONS_TOKEN,     // 注入令牌，用于获取配置
 *   OPTIONS_TYPE,             // 类型辅助，用于类型推断
 *   ASYNC_OPTIONS_TYPE,       // 类型辅助，用于异步选项类型推断
 * } = new ConfigurableModuleBuilder<DatabaseModuleOptions>()
 *   .setClassMethodName('forRoot')           // 方法名: forRoot / forRootAsync
 *   .setFactoryMethodName('createDbConfig')  // 工厂方法名: createDbConfig
 *   .setExtras<{ isGlobal?: boolean }>(
 *     { isGlobal: false },
 *     (definition, extras) => ({
 *       ...definition,
 *       global: extras.isGlobal,
 *     })
 *   )
 *   .build();
 *
 * // ============ 步骤3: 创建模块 ============
 * @Module({
 *   providers: [DatabaseService],
 *   exports: [DatabaseService],
 * })
 * export class DatabaseModule extends ConfigurableModuleClass {
 *   // 可以重写静态方法添加额外逻辑
 *   static forRoot(options: typeof OPTIONS_TYPE): DynamicModule {
 *     console.log('Registering database module with host:', options.host);
 *     return super.forRoot(options);
 *   }
 * }
 *
 * // ============ 步骤4: 在服务中使用配置 ============
 * @Injectable()
 * export class DatabaseService {
 *   constructor(
 *     @Inject(MODULE_OPTIONS_TOKEN)
 *     private options: DatabaseModuleOptions
 *   ) {
 *     this.connect();
 *   }
 *
 *   private connect() {
 *     console.log(`Connecting to ${this.options.host}:${this.options.port}`);
 *   }
 * }
 *
 * // ============ 步骤5: 导入模块 ============
 * @Module({
 *   imports: [
 *     // 同步配置
 *     DatabaseModule.forRoot({
 *       host: 'localhost',
 *       port: 5432,
 *       username: 'admin',
 *       password: 'secret',
 *       database: 'mydb',
 *       isGlobal: true,
 *     }),
 *
 *     // 或者异步配置
 *     DatabaseModule.forRootAsync({
 *       imports: [ConfigModule],
 *       useFactory: async (config: ConfigService) => ({
 *         host: config.get('DB_HOST'),
 *         port: config.get('DB_PORT'),
 *         username: config.get('DB_USER'),
 *         password: config.get('DB_PASS'),
 *         database: config.get('DB_NAME'),
 *       }),
 *       inject: [ConfigService],
 *       isGlobal: true,
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 */
export class ConfigurableModuleBuilder<
  ModuleOptions,
  StaticMethodKey extends string = typeof DEFAULT_METHOD_KEY,
  FactoryClassMethodKey extends string =
    typeof DEFAULT_FACTORY_CLASS_METHOD_KEY,
  ExtraModuleDefinitionOptions = {},
> {
  /**
   * 静态方法名（如 'register', 'forRoot'）
   * @internal
   */
  protected staticMethodKey: StaticMethodKey;

  /**
   * 工厂类方法名（如 'create'）
   * @internal
   */
  protected factoryClassMethodKey: FactoryClassMethodKey;

  /**
   * 额外选项的默认值
   * @internal
   */
  protected extras: ExtraModuleDefinitionOptions;

  /**
   * 模块定义转换函数
   * @internal
   */
  protected transformModuleDefinition: (
    definition: DynamicModule,
    extraOptions: ExtraModuleDefinitionOptions,
  ) => DynamicModule;

  /**
   * 日志记录器实例
   * @internal
   */
  protected readonly logger = new Logger(ConfigurableModuleBuilder.name);

  /**
   * 创建可配置模块构建器实例
   *
   * @param options - 构建器配置选项
   * @param parentBuilder - 父构建器（内部使用，用于链式调用时继承配置）
   *
   * @example
   * ```typescript
   * // 基础创建
   * const builder = new ConfigurableModuleBuilder<MyOptions>();
   *
   * // 带配置创建
   * const builder = new ConfigurableModuleBuilder<MyOptions>({
   *   moduleName: 'MyModule',
   *   alwaysTransient: false,
   * });
   * ```
   */
  constructor(
    protected readonly options: ConfigurableModuleBuilderOptions = {},
    parentBuilder?: ConfigurableModuleBuilder<ModuleOptions>,
  ) {
    if (parentBuilder) {
      this.staticMethodKey = parentBuilder.staticMethodKey as StaticMethodKey;
      this.factoryClassMethodKey =
        parentBuilder.factoryClassMethodKey as FactoryClassMethodKey;
      this.transformModuleDefinition =
        parentBuilder.transformModuleDefinition as (
          definition: DynamicModule,
          extraOptions: ExtraModuleDefinitionOptions,
        ) => DynamicModule;
      this.extras = parentBuilder.extras as ExtraModuleDefinitionOptions;
    }
  }

  /**
   * 注册额外选项及其处理逻辑
   *
   * 额外选项是指不属于核心模块配置但会影响模块定义的选项，
   * 最常见的例子是 `isGlobal` 选项，用于将模块注册为全局模块。
   *
   * 此方法接收两个参数：
   * 1. extras - 额外选项的默认值对象
   * 2. transformDefinition - 转换函数，用于将额外选项应用到模块定义
   *
   * @param extras - 额外选项的默认值
   * @param transformDefinition - 模块定义转换函数
   * @returns 新的构建器实例（支持链式调用）
   *
   * @example 添加全局模块支持
   * ```typescript
   * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>()
   *   .setExtras<{ isGlobal?: boolean }>(
   *     { isGlobal: false },  // 默认不是全局模块
   *     (definition, extras) => ({
   *       ...definition,
   *       global: extras.isGlobal,
   *     })
   *   )
   *   .build();
   *
   * // 使用时
   * MyModule.register({ ...options, isGlobal: true })
   * ```
   *
   * @example 添加多个额外选项
   * ```typescript
   * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>()
   *   .setExtras<{
   *     isGlobal?: boolean;
   *     controllers?: Type[];
   *   }>(
   *     { isGlobal: false, controllers: [] },
   *     (definition, extras) => ({
   *       ...definition,
   *       global: extras.isGlobal,
   *       controllers: extras.controllers,
   *     })
   *   )
   *   .build();
   * ```
   */
  setExtras<ExtraModuleDefinitionOptions>(
    extras: ExtraModuleDefinitionOptions,
    transformDefinition: (
      definition: DynamicModule,
      extras: ExtraModuleDefinitionOptions,
    ) => DynamicModule = def => def,
  ) {
    const builder = new ConfigurableModuleBuilder<
      ModuleOptions,
      StaticMethodKey,
      FactoryClassMethodKey,
      ExtraModuleDefinitionOptions
    >(this.options, this as any);
    builder.extras = extras;
    builder.transformModuleDefinition = transformDefinition;
    return builder;
  }

  /**
   * 设置静态配置方法的名称
   *
   * 动态模块需要暴露公共静态方法来接收配置参数。
   * 常见的方法名包括：
   * - forRoot: 通常用于根模块配置（只在 AppModule 调用一次）
   * - forFeature: 通常用于功能模块配置（可在多个模块调用）
   * - register: 通用注册方法
   * - configure: 配置方法
   *
   * 默认方法名为 'register'。
   *
   * @param key - 方法名称
   * @returns 新的构建器实例（支持链式调用）
   *
   * @example
   * ```typescript
   * // 使用 forRoot/forRootAsync
   * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>()
   *   .setClassMethodName('forRoot')
   *   .build();
   *
   * // 生成的模块有以下方法：
   * // - MyModule.forRoot(options)
   * // - MyModule.forRootAsync(asyncOptions)
   *
   * // 使用 configure/configureAsync
   * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>()
   *   .setClassMethodName('configure')
   *   .build();
   * ```
   */
  setClassMethodName<StaticMethodKey extends string>(key: StaticMethodKey) {
    const builder = new ConfigurableModuleBuilder<
      ModuleOptions,
      StaticMethodKey,
      FactoryClassMethodKey,
      ExtraModuleDefinitionOptions
    >(this.options, this as any);
    builder.staticMethodKey = key;
    return builder;
  }

  /**
   * 设置工厂类的配置方法名称
   *
   * 当使用工厂类（useClass）进行异步配置时，工厂类需要实现一个方法来提供配置。
   * 此方法用于指定该方法的名称。
   *
   * 默认方法名为 'create'。
   *
   * @param key - 工厂方法名称
   * @returns 新的构建器实例（支持链式调用）
   *
   * @example
   * ```typescript
   * // 使用自定义工厂方法名
   * const { ConfigurableModuleClass } = new ConfigurableModuleBuilder<Options>()
   *   .setFactoryMethodName('createOptions')
   *   .build();
   *
   * // 工厂类需要实现 createOptions 方法
   * @Injectable()
   * class OptionsFactory {
   *   createOptions(): Options {  // 方法名与设置一致
   *     return { ... };
   *   }
   * }
   *
   * // 使用
   * MyModule.registerAsync({
   *   useClass: OptionsFactory,
   * })
   * ```
   */
  setFactoryMethodName<FactoryClassMethodKey extends string>(
    key: FactoryClassMethodKey,
  ) {
    const builder = new ConfigurableModuleBuilder<
      ModuleOptions,
      StaticMethodKey,
      FactoryClassMethodKey,
      ExtraModuleDefinitionOptions
    >(this.options, this as any);
    builder.factoryClassMethodKey = key;
    return builder;
  }

  /**
   * 构建并返回可配置模块宿主对象
   *
   * 这是构建器的最终方法，返回一个包含以下内容的对象：
   * - ConfigurableModuleClass: 模块需要继承的基类
   * - MODULE_OPTIONS_TOKEN: 用于依赖注入的令牌
   * - OPTIONS_TYPE: 同步选项的类型代理（仅用于类型推断）
   * - ASYNC_OPTIONS_TYPE: 异步选项的类型代理（仅用于类型推断）
   *
   * @returns ConfigurableModuleHost 对象
   *
   * @example
   * ```typescript
   * const {
   *   ConfigurableModuleClass,
   *   MODULE_OPTIONS_TOKEN,
   *   OPTIONS_TYPE,
   *   ASYNC_OPTIONS_TYPE,
   * } = new ConfigurableModuleBuilder<MyOptions>()
   *   .setClassMethodName('forRoot')
   *   .build();
   *
   * // 继承基类创建模块
   * @Module({})
   * export class MyModule extends ConfigurableModuleClass {}
   *
   * // 在服务中注入配置
   * @Injectable()
   * export class MyService {
   *   constructor(@Inject(MODULE_OPTIONS_TOKEN) private options: MyOptions) {}
   * }
   *
   * // 使用类型代理进行类型推断
   * static forRoot(options: typeof OPTIONS_TYPE): DynamicModule {
   *   return super.forRoot(options);
   * }
   * ```
   */
  build(): ConfigurableModuleHost<
    ModuleOptions,
    StaticMethodKey,
    FactoryClassMethodKey,
    ExtraModuleDefinitionOptions
  > {
    this.staticMethodKey ??= DEFAULT_METHOD_KEY as StaticMethodKey;
    this.factoryClassMethodKey ??=
      DEFAULT_FACTORY_CLASS_METHOD_KEY as FactoryClassMethodKey;
    this.options.optionsInjectionToken ??= this.options.moduleName
      ? this.constructInjectionTokenString()
      : generateOptionsInjectionToken();
    this.transformModuleDefinition ??= definition => definition;

    return {
      ConfigurableModuleClass:
        this.createConfigurableModuleCls<ModuleOptions>(),
      MODULE_OPTIONS_TOKEN: this.options.optionsInjectionToken,
      ASYNC_OPTIONS_TYPE: this.createTypeProxy('ASYNC_OPTIONS_TYPE'),
      OPTIONS_TYPE: this.createTypeProxy('OPTIONS_TYPE'),
    };
  }

  /**
   * 根据模块名构造注入令牌字符串
   *
   * 将驼峰式模块名转换为大写蛇形格式，并添加 _MODULE_OPTIONS 后缀。
   * 例如：'HttpClient' -> 'HTTP_CLIENT_MODULE_OPTIONS'
   *
   * @returns 格式化的注入令牌字符串
   * @internal
   */
  private constructInjectionTokenString(): string {
    const moduleNameInSnakeCase = this.options
      .moduleName!.trim()
      .split(/(?=[A-Z])/)
      .join('_')
      .toUpperCase();
    return `${moduleNameInSnakeCase}_MODULE_OPTIONS`;
  }

  /**
   * 创建可配置模块类
   *
   * 这是核心方法，创建一个内部类，该类包含：
   * - 同步配置静态方法（如 register）
   * - 异步配置静态方法（如 registerAsync）
   *
   * @returns 可配置模块类
   * @internal
   */
  private createConfigurableModuleCls<ModuleOptions>(): ConfigurableModuleCls<
    ModuleOptions,
    StaticMethodKey,
    FactoryClassMethodKey
  > {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    const asyncMethodKey = this.staticMethodKey + ASYNC_METHOD_SUFFIX;

    /**
     * 内部模块类
     *
     * 提供同步和异步两种配置方式的静态方法。
     */
    class InternalModuleClass {
      /**
       * 同步配置方法
       *
       * 接收模块选项并返回动态模块定义。
       *
       * @param options - 模块选项（包含核心选项和额外选项）
       * @returns 动态模块定义
       */
      static [self.staticMethodKey](
        options: ModuleOptions & ExtraModuleDefinitionOptions,
      ): DynamicModule {
        const providers: Array<Provider> = [
          {
            provide: self.options.optionsInjectionToken!,
            useValue: this.omitExtras(options, self.extras),
          },
        ];
        if (self.options.alwaysTransient) {
          providers.push({
            provide: CONFIGURABLE_MODULE_ID,
            useValue: randomStringGenerator(),
          });
        }
        return self.transformModuleDefinition(
          {
            module: this,
            providers,
          },
          {
            ...self.extras,
            ...options,
          },
        );
      }

      /**
       * 异步配置方法
       *
       * 支持 useFactory、useClass、useExisting 三种异步配置方式。
       *
       * @param options - 异步模块选项
       * @returns 动态模块定义
       */
      static [asyncMethodKey](
        options: ConfigurableModuleAsyncOptions<ModuleOptions> &
          ExtraModuleDefinitionOptions,
      ): DynamicModule {
        const providers = this.createAsyncProviders(options);
        if (self.options.alwaysTransient) {
          providers.push({
            provide: CONFIGURABLE_MODULE_ID,
            useValue: randomStringGenerator(),
          });
        }
        return self.transformModuleDefinition(
          {
            module: this,
            imports: options.imports || [],
            providers,
          },
          {
            ...self.extras,
            ...this.extractExtrasFromAsyncOptions(options, self.extras),
          },
        );
      }

      /**
       * 从选项中移除额外选项，只保留核心模块选项
       *
       * @param input - 完整选项对象
       * @param extras - 额外选项定义
       * @returns 核心模块选项
       */
      private static omitExtras(
        input: ModuleOptions & ExtraModuleDefinitionOptions,
        extras: ExtraModuleDefinitionOptions | undefined,
      ): ModuleOptions {
        if (!extras) {
          return input;
        }
        const moduleOptions = {};
        const extrasKeys = Object.keys(extras);

        Object.keys(input as object)
          .filter(key => !extrasKeys.includes(key))
          .forEach(key => {
            moduleOptions[key] = input[key];
          });
        return moduleOptions as ModuleOptions;
      }

      /**
       * 从异步选项中提取额外选项
       *
       * @param input - 异步选项对象
       * @param extras - 额外选项定义
       * @returns 提取的额外选项
       */
      private static extractExtrasFromAsyncOptions(
        input: ConfigurableModuleAsyncOptions<ModuleOptions> &
          ExtraModuleDefinitionOptions,
        extras: ExtraModuleDefinitionOptions | undefined,
      ): Partial<ExtraModuleDefinitionOptions> {
        if (!extras) {
          return {};
        }
        const extrasOptions = {};

        Object.keys(input as object)
          .filter(key => !ASYNC_OPTIONS_METADATA_KEYS.includes(key as any))
          .forEach(key => {
            extrasOptions[key] = input[key];
          });

        return extrasOptions;
      }

      /**
       * 创建异步配置所需的提供者数组
       *
       * 根据配置方式（useFactory/useClass/useExisting）创建相应的提供者。
       *
       * @param options - 异步选项对象
       * @returns 提供者数组
       */
      private static createAsyncProviders(
        options: ConfigurableModuleAsyncOptions<ModuleOptions> &
          ExtraModuleDefinitionOptions,
      ): Provider[] {
        if (options.useExisting || options.useFactory) {
          if (options.inject && options.provideInjectionTokensFrom) {
            return [
              this.createAsyncOptionsProvider(options),
              ...getInjectionProviders(
                options.provideInjectionTokensFrom,
                options.inject,
              ),
            ];
          }
          return [this.createAsyncOptionsProvider(options)];
        }
        return [
          this.createAsyncOptionsProvider(options),
          {
            provide: options.useClass!,
            useClass: options.useClass!,
          },
        ];
      }

      /**
       * 创建异步选项提供者
       *
       * @param options - 异步选项对象
       * @returns 单个提供者
       */
      private static createAsyncOptionsProvider(
        options: ConfigurableModuleAsyncOptions<ModuleOptions>,
      ): Provider {
        if (options.useFactory) {
          return {
            provide: self.options.optionsInjectionToken!,
            useFactory: options.useFactory,
            inject: options.inject || [],
          };
        }
        return {
          provide: self.options.optionsInjectionToken!,
          useFactory: async (
            optionsFactory: ConfigurableModuleOptionsFactory<
              ModuleOptions,
              FactoryClassMethodKey
            >,
          ) =>
            await optionsFactory[
              self.factoryClassMethodKey as keyof typeof optionsFactory
            ](),
          inject: [options.useExisting || options.useClass!],
        };
      }
    }
    return InternalModuleClass as unknown as ConfigurableModuleCls<
      ModuleOptions,
      StaticMethodKey,
      FactoryClassMethodKey
    >;
  }

  /**
   * 创建类型代理对象
   *
   * 这些代理对象仅用于 TypeScript 类型推断，不应作为实际值使用。
   * 如果尝试访问代理的属性，会抛出错误。
   *
   * @param typeName - 类型名称
   * @returns 代理对象
   * @internal
   */
  private createTypeProxy(
    typeName: 'OPTIONS_TYPE' | 'ASYNC_OPTIONS_TYPE' | 'OptionsFactoryInterface',
  ) {
    const proxy = new Proxy(
      {},
      {
        get: () => {
          throw new Error(
            `"${typeName}" 不应该被作为值使用，它仅用于 TypeScript 类型推断。`,
          );
        },
      },
    );
    return proxy as any;
  }
}
