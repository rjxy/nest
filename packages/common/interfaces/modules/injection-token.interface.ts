import { Abstract } from '../abstract.interface';
import { Type } from '../type.interface';

/**
 * 注入令牌类型定义
 *
 * @description
 * 注入令牌（Injection Token）是 NestJS 依赖注入系统中用于标识提供者的唯一标识符。
 * 当容器需要解析依赖时，会根据注入令牌查找对应的提供者实例。
 *
 * 注入令牌可以是以下类型之一：
 * - `string` - 字符串令牌，适用于非类类型的提供者
 * - `symbol` - Symbol 令牌，确保令牌的唯一性
 * - `Type<T>` - 类类型，最常用的令牌形式
 * - `Abstract<T>` - 抽象类类型
 * - `Function` - 函数类型
 *
 * @usageNotes
 *
 * ### 使用类作为注入令牌（最常见）
 *
 * ```typescript
 * import { Injectable } from '@nestjs/common';
 *
 * @Injectable()
 * export class UserService {
 *   findAll() {
 *     return ['user1', 'user2'];
 *   }
 * }
 *
 * // 在其他服务中注入时，类本身就是令牌
 * @Injectable()
 * export class UserController {
 *   constructor(private userService: UserService) {}
 *   // TypeScript 会自动推断 UserService 类型并作为注入令牌
 * }
 * ```
 *
 * ### 使用字符串作为注入令牌
 *
 * ```typescript
 * import { Module, Inject } from '@nestjs/common';
 *
 * // 定义提供者时使用字符串令牌
 * @Module({
 *   providers: [
 *     {
 *       provide: 'DATABASE_CONNECTION',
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
 *
 * // 注入时使用 @Inject 装饰器指定字符串令牌
 * @Injectable()
 * export class UserRepository {
 *   constructor(
 *     @Inject('DATABASE_CONNECTION')
 *     private connection: DatabaseConnection,
 *   ) {}
 * }
 * ```
 *
 * ### 使用 Symbol 作为注入令牌
 *
 * ```typescript
 * // 创建唯一的 Symbol 令牌
 * export const CONFIG_OPTIONS = Symbol('CONFIG_OPTIONS');
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: CONFIG_OPTIONS,
 *       useValue: {
 *         apiUrl: 'https://api.example.com',
 *         timeout: 5000,
 *       },
 *     },
 *   ],
 * })
 * export class ConfigModule {}
 *
 * // 使用 Symbol 令牌注入
 * @Injectable()
 * export class ApiService {
 *   constructor(
 *     @Inject(CONFIG_OPTIONS)
 *     private config: ConfigOptions,
 *   ) {}
 * }
 * ```
 *
 * ### 使用抽象类作为注入令牌
 *
 * ```typescript
 * // 定义抽象类
 * export abstract class Logger {
 *   abstract log(message: string): void;
 *   abstract error(message: string): void;
 * }
 *
 * // 实现类
 * @Injectable()
 * export class ConsoleLogger extends Logger {
 *   log(message: string) {
 *     console.log(message);
 *   }
 *   error(message: string) {
 *     console.error(message);
 *   }
 * }
 *
 * // 使用抽象类作为令牌进行注册
 * @Module({
 *   providers: [
 *     {
 *       provide: Logger, // 抽象类作为令牌
 *       useClass: ConsoleLogger, // 实际使用的实现类
 *     },
 *   ],
 * })
 * export class LoggerModule {}
 *
 * // 注入时使用抽象类类型
 * @Injectable()
 * export class AppService {
 *   constructor(private logger: Logger) {
 *     // 实际注入的是 ConsoleLogger 实例
 *   }
 * }
 * ```
 *
 * ### 令牌选择建议
 *
 * ```typescript
 * // 1. 类令牌 - 最推荐，类型安全
 * @Injectable()
 * class MyService {}
 *
 * // 2. 字符串令牌 - 简单场景
 * const TOKEN = 'MY_TOKEN';
 *
 * // 3. Symbol 令牌 - 确保唯一性
 * const UNIQUE_TOKEN = Symbol('unique');
 *
 * // 4. 使用 InjectionToken 类（更好的实践）
 * // 虽然这里没有定义 InjectionToken 类，但建议创建常量文件统一管理
 * // tokens.ts
 * export const TOKENS = {
 *   DATABASE: 'DATABASE_CONNECTION',
 *   REDIS: Symbol('REDIS'),
 *   CONFIG: Symbol('CONFIG'),
 * } as const;
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers
 * @see https://docs.nestjs.com/fundamentals/injection-scopes
 *
 * @publicApi
 */
export type InjectionToken<T = any> =
  | string
  | symbol
  | Type<T>
  | Abstract<T>
  | Function;
