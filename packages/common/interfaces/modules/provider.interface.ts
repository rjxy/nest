import { Scope } from '../scope-options.interface';
import { Type } from '../type.interface';
import { InjectionToken } from './injection-token.interface';
import { OptionalFactoryDependency } from './optional-factory-dependency.interface';

/**
 * 提供者类型定义
 *
 * @description
 * 提供者（Provider）是 NestJS 依赖注入系统的核心概念。
 * 提供者可以是服务、仓库、工厂、助手等任何可以被注入的类或值。
 *
 * Provider 类型是一个联合类型，包含以下几种形式：
 * - `Type<any>` - 直接使用类（最简单的形式）
 * - `ClassProvider` - 类提供者（useClass）
 * - `ValueProvider` - 值提供者（useValue）
 * - `FactoryProvider` - 工厂提供者（useFactory）
 * - `ExistingProvider` - 别名提供者（useExisting）
 *
 * @usageNotes
 *
 * ### 直接使用类（简写形式）
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { UserService } from './user.service';
 *
 * @Module({
 *   providers: [UserService], // 等同于 { provide: UserService, useClass: UserService }
 * })
 * export class UserModule {}
 * ```
 *
 * ### 选择合适的提供者类型
 *
 * ```typescript
 * // 场景1：根据环境使用不同的实现 -> ClassProvider
 * // 场景2：注入配置对象或常量 -> ValueProvider
 * // 场景3：动态创建实例，需要异步操作 -> FactoryProvider
 * // 场景4：为现有提供者创建别名 -> ExistingProvider
 * ```
 *
 * @see ClassProvider
 * @see ValueProvider
 * @see FactoryProvider
 * @see ExistingProvider
 * @see https://docs.nestjs.com/fundamentals/custom-providers
 *
 * @publicApi
 */
export type Provider<T = any> =
  | Type<any>
  | ClassProvider<T>
  | ValueProvider<T>
  | FactoryProvider<T>
  | ExistingProvider<T>;

/**
 * 类提供者接口定义
 *
 * @description
 * 类提供者（Class Provider）使用 `useClass` 语法，允许为注入令牌指定一个具体的类实现。
 * 这在需要根据条件选择不同实现类时非常有用。
 *
 * 典型使用场景：
 * - 根据环境（开发/生产）使用不同的服务实现
 * - 实现策略模式，动态切换算法实现
 * - 测试时替换真实服务为模拟服务
 *
 * @usageNotes
 *
 * ### 基本用法
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * // 抽象服务
 * abstract class ConfigService {
 *   abstract get(key: string): string;
 * }
 *
 * // 开发环境实现
 * class DevConfigService extends ConfigService {
 *   get(key: string) {
 *     return process.env[key] || 'dev-default';
 *   }
 * }
 *
 * // 生产环境实现
 * class ProdConfigService extends ConfigService {
 *   get(key: string) {
 *     // 从配置中心获取
 *     return this.configCenter.get(key);
 *   }
 * }
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: ConfigService,
 *       useClass: process.env.NODE_ENV === 'development'
 *         ? DevConfigService
 *         : ProdConfigService,
 *     },
 *   ],
 * })
 * export class ConfigModule {}
 * ```
 *
 * ### 配置作用域
 *
 * ```typescript
 * import { Module, Scope } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: RequestLogger,
 *       useClass: RequestLogger,
 *       scope: Scope.REQUEST, // 每个请求创建新实例
 *     },
 *   ],
 * })
 * export class LoggerModule {}
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers#class-providers-useclass
 * @see https://docs.nestjs.com/fundamentals/injection-scopes
 *
 * @publicApi
 */
export interface ClassProvider<T = any> {
  /**
   * 注入令牌
   *
   * @description
   * 用于标识此提供者的唯一令牌。其他类可以使用此令牌来注入该提供者。
   * 可以是类、字符串、Symbol 或抽象类。
   *
   * @example
   * ```typescript
   * // 使用类作为令牌
   * { provide: UserService, useClass: UserServiceImpl }
   *
   * // 使用字符串作为令牌
   * { provide: 'USER_SERVICE', useClass: UserServiceImpl }
   * ```
   */
  provide: InjectionToken;

  /**
   * 要实例化的类
   *
   * @description
   * 指定要用于创建提供者实例的类。
   * NestJS 会实例化此类并在需要注入时使用该实例。
   *
   * @example
   * ```typescript
   * {
   *   provide: Logger,
   *   useClass: FileLogger, // 使用 FileLogger 类创建实例
   * }
   * ```
   */
  useClass: Type<T>;

  /**
   * 提供者的生命周期作用域
   *
   * @description
   * 可选参数，定义提供者实例的生命周期。
   *
   * - `Scope.DEFAULT` - 单例模式（默认）
   * - `Scope.TRANSIENT` - 每次注入创建新实例
   * - `Scope.REQUEST` - 每个请求创建新实例
   *
   * @example
   * ```typescript
   * {
   *   provide: SessionService,
   *   useClass: SessionService,
   *   scope: Scope.REQUEST,
   * }
   * ```
   */
  scope?: Scope;

  /**
   * 此选项仅在工厂提供者中可用
   *
   * @description
   * ClassProvider 不支持 inject 属性。
   * 如果需要手动注入依赖，请使用 FactoryProvider。
   *
   * @see FactoryProvider
   */
  inject?: never;

  /**
   * 是否标记为持久提供者
   *
   * @description
   * 当设置为 `true` 时，该提供者将被标记为持久的。
   * 此标志可与自定义上下文 ID 工厂策略结合使用，以构建延迟加载的 DI 子树。
   *
   * 注意：此标志只能与 `scope: Scope.REQUEST` 一起使用。
   *
   * @example
   * ```typescript
   * {
   *   provide: TenantService,
   *   useClass: TenantService,
   *   scope: Scope.REQUEST,
   *   durable: true, // 在请求结束后保持实例
   * }
   * ```
   */
  durable?: boolean;
}

/**
 * 值提供者接口定义
 *
 * @description
 * 值提供者（Value Provider）使用 `useValue` 语法，允许注入一个现有的值或对象。
 * 这对于注入配置对象、常量、外部库实例或模拟对象非常有用。
 *
 * 典型使用场景：
 * - 注入配置对象
 * - 注入第三方库实例
 * - 在测试中注入模拟对象
 * - 注入常量值
 *
 * @usageNotes
 *
 * ### 注入配置对象
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * const databaseConfig = {
 *   host: 'localhost',
 *   port: 5432,
 *   username: 'admin',
 *   password: 'secret',
 * };
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'DATABASE_CONFIG',
 *       useValue: databaseConfig,
 *     },
 *   ],
 * })
 * export class DatabaseModule {}
 *
 * // 使用时
 * @Injectable()
 * export class DatabaseService {
 *   constructor(
 *     @Inject('DATABASE_CONFIG') private config: typeof databaseConfig,
 *   ) {}
 * }
 * ```
 *
 * ### 注入外部库实例
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import * as Redis from 'ioredis';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'REDIS_CLIENT',
 *       useValue: new Redis({
 *         host: 'localhost',
 *         port: 6379,
 *       }),
 *     },
 *   ],
 * })
 * export class CacheModule {}
 * ```
 *
 * ### 测试中的模拟对象
 *
 * ```typescript
 * const mockUserService = {
 *   findAll: jest.fn().mockResolvedValue([]),
 *   findOne: jest.fn().mockResolvedValue({ id: 1, name: 'Test' }),
 * };
 *
 * const module = await Test.createTestingModule({
 *   providers: [
 *     {
 *       provide: UserService,
 *       useValue: mockUserService,
 *     },
 *   ],
 * }).compile();
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers#value-providers-usevalue
 *
 * @publicApi
 */
export interface ValueProvider<T = any> {
  /**
   * 注入令牌
   *
   * @description
   * 用于标识此提供者的唯一令牌。
   *
   * @example
   * ```typescript
   * { provide: 'API_KEY', useValue: 'my-secret-key' }
   * ```
   */
  provide: InjectionToken;

  /**
   * 要注入的值
   *
   * @description
   * 指定要注入的实际值。可以是任何类型：对象、字符串、数字、数组等。
   *
   * @example
   * ```typescript
   * // 注入对象
   * { provide: 'CONFIG', useValue: { apiUrl: 'https://api.example.com' } }
   *
   * // 注入数组
   * { provide: 'ALLOWED_ORIGINS', useValue: ['http://localhost:3000'] }
   *
   * // 注入类实例
   * { provide: 'HTTP_CLIENT', useValue: new HttpClient() }
   * ```
   */
  useValue: T;

  /**
   * 此选项仅在工厂提供者中可用
   *
   * @description
   * ValueProvider 不支持 inject 属性。
   *
   * @see FactoryProvider
   */
  inject?: never;
}

/**
 * 工厂提供者接口定义
 *
 * @description
 * 工厂提供者（Factory Provider）使用 `useFactory` 语法，
 * 允许通过工厂函数动态创建提供者实例。
 *
 * 这是最灵活的提供者类型，适用于以下场景：
 * - 需要基于其他提供者创建实例
 * - 需要执行异步操作（返回 Promise）
 * - 需要复杂的初始化逻辑
 * - 需要条件性地创建不同的实例
 *
 * @usageNotes
 *
 * ### 基本工厂提供者
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'CONNECTION',
 *       useFactory: () => {
 *         return new DatabaseConnection({
 *           host: 'localhost',
 *           port: 5432,
 *         });
 *       },
 *     },
 *   ],
 * })
 * export class DatabaseModule {}
 * ```
 *
 * ### 注入依赖到工厂函数
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     ConfigService,
 *     {
 *       provide: 'DATABASE_CONNECTION',
 *       useFactory: (configService: ConfigService) => {
 *         const dbConfig = configService.getDatabaseConfig();
 *         return new DatabaseConnection(dbConfig);
 *       },
 *       inject: [ConfigService], // 注入 ConfigService
 *     },
 *   ],
 * })
 * export class DatabaseModule {}
 * ```
 *
 * ### 异步工厂提供者
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'ASYNC_CONNECTION',
 *       useFactory: async (configService: ConfigService) => {
 *         const config = await configService.loadFromRemote();
 *         const connection = new DatabaseConnection(config);
 *         await connection.connect();
 *         return connection;
 *       },
 *       inject: [ConfigService],
 *     },
 *   ],
 * })
 * export class DatabaseModule {}
 * ```
 *
 * ### 使用可选依赖
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'CACHE_SERVICE',
 *       useFactory: (redis?: RedisService) => {
 *         if (redis) {
 *           return new RedisCacheService(redis);
 *         }
 *         return new MemoryCacheService();
 *       },
 *       inject: [{ token: RedisService, optional: true }],
 *     },
 *   ],
 * })
 * export class CacheModule {}
 * ```
 *
 * ### 请求作用域的工厂提供者
 *
 * ```typescript
 * import { Module, Scope } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'REQUEST_CONTEXT',
 *       useFactory: (request: Request) => {
 *         return {
 *           userId: request.user?.id,
 *           timestamp: Date.now(),
 *         };
 *       },
 *       inject: [REQUEST], // 注入当前请求对象
 *       scope: Scope.REQUEST,
 *     },
 *   ],
 * })
 * export class ContextModule {}
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers#factory-providers-usefactory
 * @see https://docs.nestjs.com/fundamentals/injection-scopes
 *
 * @publicApi
 */
export interface FactoryProvider<T = any> {
  /**
   * 注入令牌
   *
   * @description
   * 用于标识此提供者的唯一令牌。
   *
   * @example
   * ```typescript
   * { provide: 'DB_CONNECTION', useFactory: () => createConnection() }
   * ```
   */
  provide: InjectionToken;

  /**
   * 工厂函数
   *
   * @description
   * 返回提供者实例的工厂函数。
   * 可以返回同步值或 Promise（支持异步创建）。
   * 工厂函数的参数由 `inject` 数组中指定的依赖项按顺序提供。
   *
   * @example
   * ```typescript
   * // 同步工厂
   * {
   *   provide: 'SIMPLE_VALUE',
   *   useFactory: () => 'Hello World',
   * }
   *
   * // 异步工厂
   * {
   *   provide: 'ASYNC_DATA',
   *   useFactory: async () => {
   *     const data = await fetchFromApi();
   *     return processData(data);
   *   },
   * }
   *
   * // 带依赖的工厂
   * {
   *   provide: 'COMPLEX_SERVICE',
   *   useFactory: (dep1: Service1, dep2: Service2) => {
   *     return new ComplexService(dep1, dep2);
   *   },
   *   inject: [Service1, Service2],
   * }
   * ```
   */
  useFactory: (...args: any[]) => T | Promise<T>;

  /**
   * 要注入到工厂函数的依赖列表
   *
   * @description
   * 可选参数，指定要注入到工厂函数的提供者列表。
   * 数组中的每个元素对应工厂函数的一个参数（按顺序）。
   *
   * 支持的元素类型：
   * - `InjectionToken` - 标准注入令牌
   * - `OptionalFactoryDependency` - 可选依赖配置
   *
   * @example
   * ```typescript
   * {
   *   provide: 'SERVICE',
   *   useFactory: (config, logger, cache?) => {
   *     return new Service(config, logger, cache);
   *   },
   *   inject: [
   *     ConfigService,                            // 必需依赖
   *     LoggerService,                            // 必需依赖
   *     { token: CacheService, optional: true },  // 可选依赖
   *   ],
   * }
   * ```
   */
  inject?: Array<InjectionToken | OptionalFactoryDependency>;

  /**
   * 工厂返回实例的生命周期作用域
   *
   * @description
   * 可选参数，定义工厂函数返回的实例的生命周期。
   *
   * @example
   * ```typescript
   * {
   *   provide: 'REQUEST_SCOPED_SERVICE',
   *   useFactory: () => new RequestScopedService(),
   *   scope: Scope.REQUEST,
   * }
   * ```
   */
  scope?: Scope;

  /**
   * 是否标记为持久提供者
   *
   * @description
   * 当设置为 `true` 时，该提供者将被标记为持久的。
   * 此标志可与自定义上下文 ID 工厂策略结合使用，以构建延迟加载的 DI 子树。
   *
   * 注意：此标志只能与 `scope: Scope.REQUEST` 一起使用。
   *
   * @example
   * ```typescript
   * {
   *   provide: 'DURABLE_SERVICE',
   *   useFactory: () => new DurableService(),
   *   scope: Scope.REQUEST,
   *   durable: true,
   * }
   * ```
   */
  durable?: boolean;
}

/**
 * 别名提供者接口定义
 *
 * @description
 * 别名提供者（Existing Provider / Alias Provider）使用 `useExisting` 语法，
 * 为现有提供者创建一个别名。当注入别名令牌时，实际注入的是被引用的原始提供者实例。
 *
 * 典型使用场景：
 * - 为服务创建多个访问名称
 * - 实现接口隔离原则（ISP）
 * - 向后兼容重命名的服务
 * - 创建更具语义化的注入令牌
 *
 * @usageNotes
 *
 * ### 基本别名
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     LoggerService,
 *     {
 *       provide: 'Logger', // 别名
 *       useExisting: LoggerService, // 指向原始服务
 *     },
 *   ],
 * })
 * export class LoggerModule {}
 *
 * // 两种注入方式得到相同的实例
 * @Injectable()
 * export class MyService {
 *   constructor(
 *     private logger1: LoggerService,
 *     @Inject('Logger') private logger2: LoggerService,
 *   ) {
 *     console.log(logger1 === logger2); // true
 *   }
 * }
 * ```
 *
 * ### 接口隔离示例
 *
 * ```typescript
 * // 定义多个接口
 * interface Reader {
 *   read(): string;
 * }
 *
 * interface Writer {
 *   write(data: string): void;
 * }
 *
 * // 实现类同时实现多个接口
 * @Injectable()
 * class FileService implements Reader, Writer {
 *   read() { return 'data'; }
 *   write(data: string) { /* ... *\/ }
 * }
 *
 * @Module({
 *   providers: [
 *     FileService,
 *     // 为不同接口创建别名
 *     { provide: 'Reader', useExisting: FileService },
 *     { provide: 'Writer', useExisting: FileService },
 *   ],
 * })
 * export class FileModule {}
 *
 * // 消费者只依赖需要的接口
 * @Injectable()
 * export class ReportService {
 *   constructor(@Inject('Reader') private reader: Reader) {}
 *   // 只能调用 read() 方法
 * }
 * ```
 *
 * ### 向后兼容
 *
 * ```typescript
 * @Module({
 *   providers: [
 *     NewUserService,
 *     // 保留旧名称作为别名，支持渐进式迁移
 *     {
 *       provide: 'OldUserService',
 *       useExisting: NewUserService,
 *     },
 *     // 或者使用类作为令牌
 *     {
 *       provide: LegacyUserService,
 *       useExisting: NewUserService,
 *     },
 *   ],
 * })
 * export class UserModule {}
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers#alias-providers-useexisting
 *
 * @publicApi
 */
export interface ExistingProvider<T = any> {
  /**
   * 注入令牌（别名）
   *
   * @description
   * 用于标识此别名的唯一令牌。
   * 当使用此令牌注入时，实际返回的是 `useExisting` 指向的提供者实例。
   *
   * @example
   * ```typescript
   * { provide: 'Alias', useExisting: OriginalService }
   * ```
   */
  provide: InjectionToken;

  /**
   * 被引用的原始提供者
   *
   * @description
   * 指定要创建别名的目标提供者。
   * 注入别名令牌时，将返回此提供者的实例。
   *
   * @example
   * ```typescript
   * // 使用类引用
   * { provide: 'LogAlias', useExisting: LoggerService }
   *
   * // 使用字符串令牌引用
   * { provide: 'ConfigAlias', useExisting: 'CONFIG_SERVICE' }
   * ```
   */
  useExisting: any;
}
