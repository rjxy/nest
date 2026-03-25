import { Type } from '../type.interface';
import { ModuleMetadata } from './module-metadata.interface';

/**
 * 动态模块接口定义
 *
 * @description
 * 动态模块是 NestJS 模块系统中的一个高级特性，允许在运行时动态配置模块的属性。
 * 与静态模块不同，动态模块可以根据不同的配置参数返回不同的模块配置。
 *
 * 动态模块通常用于以下场景：
 * - 数据库连接模块（根据不同环境使用不同的连接配置）
 * - 配置模块（根据配置文件动态加载配置）
 * - 第三方服务集成模块（如 Redis、MongoDB 等）
 * - 需要异步初始化的模块
 *
 * @usageNotes
 *
 * ### 基本使用示例
 *
 * ```typescript
 * import { Module, DynamicModule } from '@nestjs/common';
 * import { DatabaseService } from './database.service';
 *
 * interface DatabaseOptions {
 *   host: string;
 *   port: number;
 *   username: string;
 *   password: string;
 * }
 *
 * @Module({})
 * export class DatabaseModule {
 *   // 同步注册方法
 *   static register(options: DatabaseOptions): DynamicModule {
 *     return {
 *       module: DatabaseModule,
 *       providers: [
 *         {
 *           provide: 'DATABASE_OPTIONS',
 *           useValue: options,
 *         },
 *         DatabaseService,
 *       ],
 *       exports: [DatabaseService],
 *     };
 *   }
 *
 *   // 异步注册方法（支持从配置服务获取配置）
 *   static registerAsync(options: {
 *     useFactory: (...args: any[]) => Promise<DatabaseOptions> | DatabaseOptions;
 *     inject?: any[];
 *   }): DynamicModule {
 *     return {
 *       module: DatabaseModule,
 *       providers: [
 *         {
 *           provide: 'DATABASE_OPTIONS',
 *           useFactory: options.useFactory,
 *           inject: options.inject || [],
 *         },
 *         DatabaseService,
 *       ],
 *       exports: [DatabaseService],
 *     };
 *   }
 * }
 * ```
 *
 * ### 在 AppModule 中使用动态模块
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { DatabaseModule } from './database/database.module';
 * import { ConfigModule, ConfigService } from '@nestjs/config';
 *
 * @Module({
 *   imports: [
 *     // 同步方式
 *     DatabaseModule.register({
 *       host: 'localhost',
 *       port: 5432,
 *       username: 'admin',
 *       password: 'secret',
 *     }),
 *
 *     // 或者异步方式（推荐用于生产环境）
 *     DatabaseModule.registerAsync({
 *       inject: [ConfigService],
 *       useFactory: (configService: ConfigService) => ({
 *         host: configService.get('DB_HOST'),
 *         port: configService.get('DB_PORT'),
 *         username: configService.get('DB_USERNAME'),
 *         password: configService.get('DB_PASSWORD'),
 *       }),
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * ### 全局动态模块
 *
 * ```typescript
 * @Module({})
 * export class ConfigModule {
 *   static forRoot(): DynamicModule {
 *     return {
 *       module: ConfigModule,
 *       global: true, // 设置为全局模块，无需在每个模块中导入
 *       providers: [ConfigService],
 *       exports: [ConfigService],
 *     };
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/modules#dynamic-modules
 * @see ModuleMetadata
 *
 * @publicApi
 */
export interface DynamicModule extends ModuleMetadata {
  /**
   * 模块类引用
   *
   * @description
   * 指定当前动态模块所属的模块类。这是动态模块配置中必须的属性，
   * 用于告诉 NestJS 依赖注入系统这个配置属于哪个模块。
   *
   * @example
   * ```typescript
   * @Module({})
   * export class MyModule {
   *   static forRoot(): DynamicModule {
   *     return {
   *       module: MyModule, // 必须指定模块类引用
   *       providers: [MyService],
   *     };
   *   }
   * }
   * ```
   */
  module: Type<any>;

  /**
   * 是否将此模块设置为全局模块
   *
   * @description
   * 当设置为 `true` 时，该模块将成为全局作用域模块。
   * 全局模块一旦被导入到任何模块中，其导出的提供者将在所有模块中可见。
   * 这意味着其他模块无需再次导入该模块即可使用其导出的服务。
   *
   * 适用场景：
   * - 配置模块（ConfigModule）
   * - 日志模块（LoggerModule）
   * - 数据库连接模块
   * - 缓存模块
   * - 其他需要在整个应用中共享的基础设施模块
   *
   * @default false
   *
   * @example
   * ```typescript
   * @Module({})
   * export class LoggerModule {
   *   static forRoot(): DynamicModule {
   *     return {
   *       module: LoggerModule,
   *       global: true, // 全局可用
   *       providers: [LoggerService],
   *       exports: [LoggerService],
   *     };
   *   }
   * }
   *
   * // AppModule 中导入一次
   * @Module({
   *   imports: [LoggerModule.forRoot()],
   * })
   * export class AppModule {}
   *
   * // 其他模块无需导入即可使用 LoggerService
   * @Module({})
   * export class UserModule {
   *   constructor(private logger: LoggerService) {
   *     // LoggerService 可直接注入使用
   *   }
   * }
   * ```
   */
  global?: boolean;
}
