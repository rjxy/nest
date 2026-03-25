/**
 * @fileoverview Inject 注入装饰器
 *
 * @Inject() 是 NestJS 依赖注入系统的核心装饰器之一。
 * 用于显式指定要注入的依赖，特别是当依赖不能通过 TypeScript 类型自动推断时。
 *
 * 使用场景:
 * 1. 注入自定义 Provider（使用字符串或 Symbol 作为 token）
 * 2. 注入接口类型（TypeScript 接口在运行时不存在）
 * 3. 解决循环依赖（配合 forwardRef）
 * 4. 属性注入（而非构造函数注入）
 *
 * 注入 Token 类型:
 * - 类引用（Class Reference）: 最常见，用于注入 @Injectable() 装饰的类
 * - 字符串（String）: 用于自定义 Provider
 * - Symbol: 用于确保 token 唯一性
 * - ForwardReference: 用于解决循环依赖
 *
 * 元数据存储:
 * - SELF_DECLARED_DEPS_METADATA: 存储构造函数参数的注入信息
 * - PROPERTY_DEPS_METADATA: 存储属性注入的信息
 */

import {
  PARAMTYPES_METADATA,
  PROPERTY_DEPS_METADATA,
  SELF_DECLARED_DEPS_METADATA,
} from '../../constants';
import { ForwardReference, InjectionToken } from '../../interfaces';
import { isUndefined } from '../../utils/shared.utils';

/**
 * @Inject() 装饰器
 *
 * 标记构造函数参数或类属性为依赖注入的目标。
 * 当 TypeScript 无法自动推断类型时，必须使用此装饰器显式指定注入 token。
 *
 * 工作原理:
 * 1. 参数装饰器模式: 存储参数索引和 token 到 SELF_DECLARED_DEPS_METADATA
 * 2. 属性装饰器模式: 存储属性名和类型到 PROPERTY_DEPS_METADATA
 * 3. IoC 容器在实例化时读取这些元数据，解析并注入依赖
 *
 * @param token 注入令牌，用于在 IoC 容器中查找对应的 Provider
 * @returns PropertyDecorator & ParameterDecorator 属性装饰器和参数装饰器的组合
 *
 * @example
 * ```typescript
 * // 场景1: 注入自定义字符串 Token 的 Provider
 *
 * // 定义 Provider
 * const databaseProviders = [
 *   {
 *     provide: 'DATABASE_CONNECTION',
 *     useFactory: async () => {
 *       return await createConnection();
 *     },
 *   },
 * ];
 *
 * // 注入使用
 * @Injectable()
 * export class UserRepository {
 *   constructor(
 *     @Inject('DATABASE_CONNECTION')
 *     private connection: Connection,
 *   ) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 注入接口类型（TypeScript 接口运行时不存在）
 *
 * // 定义接口和实现
 * interface LoggerService {
 *   log(message: string): void;
 * }
 *
 * @Injectable()
 * class ConsoleLoggerService implements LoggerService {
 *   log(message: string) {
 *     console.log(message);
 *   }
 * }
 *
 * // 模块配置
 * @Module({
 *   providers: [
 *     {
 *       provide: 'LoggerService',
 *       useClass: ConsoleLoggerService,
 *     },
 *   ],
 * })
 * export class AppModule {}
 *
 * // 注入使用
 * @Injectable()
 * export class AppService {
 *   constructor(
 *     @Inject('LoggerService')
 *     private logger: LoggerService,
 *   ) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 使用 Symbol 作为 Token（确保唯一性）
 *
 * export const CONFIG_OPTIONS = Symbol('CONFIG_OPTIONS');
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: CONFIG_OPTIONS,
 *       useValue: { apiKey: 'xxx', timeout: 5000 },
 *     },
 *   ],
 * })
 * export class ConfigModule {}
 *
 * @Injectable()
 * export class ApiService {
 *   constructor(
 *     @Inject(CONFIG_OPTIONS)
 *     private config: { apiKey: string; timeout: number },
 *   ) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 解决循环依赖（配合 forwardRef）
 *
 * // a.service.ts
 * @Injectable()
 * export class AService {
 *   constructor(
 *     @Inject(forwardRef(() => BService))
 *     private bService: BService,
 *   ) {}
 * }
 *
 * // b.service.ts
 * @Injectable()
 * export class BService {
 *   constructor(
 *     @Inject(forwardRef(() => AService))
 *     private aService: AService,
 *   ) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 属性注入（替代构造函数注入）
 *
 * @Injectable()
 * export class CatsService {
 *   @Inject('CAT_REPOSITORY')
 *   private readonly catRepository: Repository<Cat>;
 *
 *   findAll() {
 *     return this.catRepository.find();
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 无参数调用 @Inject() - 自动推断类型
 *
 * @Injectable()
 * export class OrderService {
 *   constructor(
 *     @Inject()  // 等同于 @Inject(UserService)
 *     private userService: UserService,
 *   ) {}
 * }
 * ```
 */
export function Inject(
  token?: InjectionToken | ForwardReference,
): PropertyDecorator & ParameterDecorator {
  // 记录 @Inject() 是否有传入参数
  // 这用于区分 @Inject() 和 @Inject(undefined) 的情况
  const injectCallHasArguments = arguments.length > 0;

  return (target: object, key: string | symbol | undefined, index?: number) => {
    // 确定注入类型（token）
    // 1. 优先使用传入的 token
    // 2. 如果没有，尝试从 design:type 元数据获取（属性注入场景）
    let type = token || Reflect.getMetadata('design:type', target, key!);

    // 如果仍然没有 type，且 @Inject() 没有传入参数
    // 尝试从构造函数参数类型元数据中推断（TypeScript 编译器生成）
    if (!type && !injectCallHasArguments) {
      type = Reflect.getMetadata(PARAMTYPES_METADATA, target, key!)?.[index!];
    }

    // 判断是参数装饰器还是属性装饰器
    if (!isUndefined(index)) {
      // === 参数装饰器模式（构造函数参数注入）===

      // 获取已存在的依赖数组
      let dependencies =
        Reflect.getMetadata(SELF_DECLARED_DEPS_METADATA, target) || [];

      // 添加新的依赖信息：参数索引 + 注入 token
      dependencies = [...dependencies, { index, param: type }];

      // 存储回元数据
      Reflect.defineMetadata(SELF_DECLARED_DEPS_METADATA, dependencies, target);
      return;
    }

    // === 属性装饰器模式（属性注入）===

    // 获取已存在的属性依赖数组
    let properties =
      Reflect.getMetadata(PROPERTY_DEPS_METADATA, target.constructor) || [];

    // 添加新的属性依赖信息：属性名 + 类型
    properties = [...properties, { key, type }];

    // 存储回元数据（注意是存储在 constructor 上）
    Reflect.defineMetadata(
      PROPERTY_DEPS_METADATA,
      properties,
      target.constructor,
    );
  };
}
