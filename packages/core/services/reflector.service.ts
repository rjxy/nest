import { CustomDecorator, SetMetadata, Type } from '@nestjs/common';
import { isEmpty, isObject } from '@nestjs/common/utils/shared.utils';
import { uid } from 'uid';

/**
 * 创建装饰器的配置选项接口
 *
 * 此接口定义了使用 Reflector.createDecorator() 创建自定义装饰器时可以传入的配置项。
 * 通过这些配置，你可以自定义元数据的存储键名和值转换逻辑。
 *
 * @template TParam - 装饰器接收的参数类型
 * @template TTransformed - 转换后的元数据值类型，默认与 TParam 相同
 *
 * @example
 * ```typescript
 * // 基本用法：创建一个角色装饰器
 * const Roles = Reflector.createDecorator<string[]>();
 *
 * // 使用自定义 key
 * const Roles = Reflector.createDecorator<string[]>({
 *   key: 'custom-roles-key',
 * });
 *
 * // 使用 transform 转换值
 * const Roles = Reflector.createDecorator<string, string[]>({
 *   transform: (value) => [value.toUpperCase()],
 * });
 * ```
 *
 * @publicApi
 */
export interface CreateDecoratorOptions<TParam = any, TTransformed = TParam> {
  /**
   * 元数据的存储键名
   *
   * 如果不指定，将自动生成一个 21 位的唯一标识符（uid）。
   * 指定自定义 key 可以方便地与其他系统或手动 SetMetadata 配合使用。
   *
   * @default uid(21)
   */
  key?: string;

  /**
   * 元数据值的转换函数
   *
   * 在装饰器被使用时，会先通过此函数转换传入的值，然后再存储为元数据。
   * 这对于值的标准化、验证或类型转换非常有用。
   *
   * @param value - 装饰器接收的原始参数值
   * @returns 转换后的值，将作为元数据存储
   *
   * @default value => value （直接返回原值，不做转换）
   */
  transform?: (value: TParam) => TTransformed;
}

/**
 * 包含 transform 函数的必选配置类型
 *
 * 当需要强制要求 transform 函数时使用此类型。
 * 这是一个内部辅助类型，用于方法重载的类型推断。
 */
type CreateDecoratorWithTransformOptions<
  TParam,
  TTransformed = TParam,
> = CreateDecoratorOptions<TParam, TTransformed> &
  Required<Pick<CreateDecoratorOptions<TParam, TTransformed>, 'transform'>>;

/**
 * 可反射装饰器类型
 *
 * 这是通过 Reflector.createDecorator() 创建的装饰器的类型定义。
 * 它既是一个装饰器函数，也包含一个 KEY 属性用于后续的元数据读取。
 *
 * @template TParam - 装饰器接收的参数类型
 * @template TTransformed - 转换后的元数据值类型
 *
 * @example
 * ```typescript
 * // 创建装饰器
 * const Roles = Reflector.createDecorator<string[]>();
 *
 * // Roles 函数可以作为装饰器使用
 * @Roles(['admin', 'user'])
 * class MyController {}
 *
 * // 同时 Roles.KEY 可以用于直接读取元数据
 * const roles = Reflect.getMetadata(Roles.KEY, MyController);
 * ```
 *
 * @publicApi
 */
export type ReflectableDecorator<TParam, TTransformed = TParam> = ((
  opts?: TParam,
) => CustomDecorator) & {
  /**
   * 元数据存储键名
   *
   * 可以使用此 KEY 直接通过 Reflect API 读取元数据，
   * 也可以配合 Reflector 服务使用。
   */
  KEY: string;
};

/**
 * Reflector 反射器服务类
 *
 * Reflector 是 NestJS 提供的核心反射工具类，用于读取装饰器设置的元数据。
 * 它是实现守卫(Guards)、拦截器(Interceptors)等功能的基础设施。
 *
 * ## 核心概念
 *
 * 在 NestJS 中，装饰器通过 `Reflect.defineMetadata()` 将元数据附加到类或方法上。
 * Reflector 提供了便捷的 API 来读取这些元数据，支持以下场景：
 *
 * 1. **单一目标读取**：从单个类或方法获取元数据
 * 2. **多目标读取**：从多个目标批量获取元数据
 * 3. **合并读取**：获取多个目标的元数据并合并
 * 4. **覆盖读取**：获取多个目标中第一个有效的元数据值
 *
 * ## 使用场景
 *
 * 最常见的使用场景是在守卫中读取路由处理器上的权限元数据：
 *
 * @example
 * ```typescript
 * // 1. 创建自定义装饰器
 * import { Reflector } from '@nestjs/core';
 *
 * export const Roles = Reflector.createDecorator<string[]>();
 *
 * // 2. 在控制器中使用装饰器
 * @Controller('users')
 * export class UsersController {
 *   @Get()
 *   @Roles(['admin', 'moderator'])
 *   findAll() {
 *     return this.usersService.findAll();
 *   }
 * }
 *
 * // 3. 在守卫中读取元数据
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     // 使用装饰器对象读取
 *     const roles = this.reflector.get(Roles, context.getHandler());
 *
 *     // 或者使用字符串 key 读取
 *     // const roles = this.reflector.get<string[]>('roles', context.getHandler());
 *
 *     if (!roles) {
 *       return true; // 没有设置角色要求，允许访问
 *     }
 *
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *     return roles.some(role => user.roles?.includes(role));
 *   }
 * }
 * ```
 *
 * ## 多级元数据处理
 *
 * 在实际应用中，元数据可能同时设置在控制器类和方法上。
 * Reflector 提供了多种策略来处理这种情况：
 *
 * @example
 * ```typescript
 * @Controller('users')
 * @Roles(['user']) // 控制器级别
 * export class UsersController {
 *   @Get()
 *   @Roles(['admin']) // 方法级别
 *   findAll() {}
 * }
 *
 * // 在守卫中处理多级元数据
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     // 方法一：合并所有角色 -> ['admin', 'user']
 *     const roles = this.reflector.getAllAndMerge(Roles, [
 *       context.getHandler(), // 方法
 *       context.getClass(),   // 控制器类
 *     ]);
 *
 *     // 方法二：方法优先覆盖 -> ['admin']
 *     const roles = this.reflector.getAllAndOverride(Roles, [
 *       context.getHandler(), // 方法优先
 *       context.getClass(),   // 类作为后备
 *     ]);
 *
 *     // 根据业务需求选择合适的策略
 *     return this.matchRoles(roles, user.roles);
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/guards#putting-it-all-together
 * @publicApi
 */
export class Reflector {
  /**
   * 创建一个可反射的自定义装饰器
   *
   * 此静态方法用于创建强类型的元数据装饰器，是 `@SetMetadata()` 的类型安全替代方案。
   * 创建的装饰器可以直接用于 Reflector 的各种读取方法。
   *
   * ## 优势
   *
   * - **类型安全**：TypeScript 可以推断元数据的类型
   * - **自动生成 KEY**：无需手动管理元数据 key 字符串
   * - **支持值转换**：可以在存储前转换元数据值
   *
   * @template TParam - 装饰器参数类型
   * @template TTransformed - 转换后的类型（可选）
   * @param options - 装饰器配置选项
   * @returns 返回一个可反射装饰器，包含 KEY 属性
   *
   * @example
   * ```typescript
   * // 示例 1：基本用法 - 创建角色装饰器
   * const Roles = Reflector.createDecorator<string[]>();
   *
   * @Controller()
   * export class AppController {
   *   @Get()
   *   @Roles(['admin', 'moderator'])
   *   getData() {}
   * }
   *
   * // 读取元数据
   * const roles = reflector.get(Roles, handler); // 类型为 string[]
   * ```
   *
   * @example
   * ```typescript
   * // 示例 2：使用自定义 key
   * const CacheKey = Reflector.createDecorator<string>({
   *   key: 'cache:key',
   * });
   *
   * @CacheKey('user-list')
   * getUsers() {}
   *
   * // 可以直接使用 key 字符串读取
   * Reflect.getMetadata('cache:key', handler); // 'user-list'
   * ```
   *
   * @example
   * ```typescript
   * // 示例 3：使用 transform 转换值
   * const Permissions = Reflector.createDecorator<string, string[]>({
   *   transform: (permission) => [permission.toUpperCase()],
   * });
   *
   * @Permissions('read')  // 存储为 ['READ']
   * getResource() {}
   * ```
   *
   * @example
   * ```typescript
   * // 示例 4：复杂转换 - 配置对象
   * interface CacheConfig {
   *   ttl: number;
   *   key?: string;
   * }
   *
   * const Cache = Reflector.createDecorator<Partial<CacheConfig>, CacheConfig>({
   *   transform: (config) => ({
   *     ttl: config.ttl ?? 60,
   *     key: config.key ?? 'default',
   *   }),
   * });
   *
   * @Cache({ ttl: 300 })  // 存储为 { ttl: 300, key: 'default' }
   * getCachedData() {}
   * ```
   */
  static createDecorator<TParam>(
    options?: CreateDecoratorOptions<TParam>,
  ): ReflectableDecorator<TParam>;
  static createDecorator<TParam, TTransformed>(
    options: CreateDecoratorWithTransformOptions<TParam, TTransformed>,
  ): ReflectableDecorator<TParam, TTransformed>;
  static createDecorator<TParam, TTransformed = TParam>(
    options: CreateDecoratorOptions<TParam, TTransformed> = {},
  ): ReflectableDecorator<TParam, TTransformed> {
    // 如果没有指定 key，则自动生成一个 21 位的唯一标识符
    const metadataKey = options.key ?? uid(21);

    // 创建装饰器函数
    // 装饰器可以应用于类、方法或属性
    const decoratorFn =
      (metadataValue: TParam) =>
      (target: object | Function, key?: string | symbol, descriptor?: any) => {
        // 如果提供了 transform 函数，则转换值；否则直接使用原值
        const value = options.transform
          ? options.transform(metadataValue)
          : metadataValue;
        // 使用 SetMetadata 设置元数据，如果值为 undefined/null 则存储空对象
        SetMetadata(metadataKey, value ?? {})(target, key!, descriptor);
      };

    // 将 metadataKey 作为 KEY 属性附加到装饰器函数上
    // 这样可以通过 Decorator.KEY 直接获取元数据键名
    decoratorFn.KEY = metadataKey;
    return decoratorFn as ReflectableDecorator<TParam, TTransformed>;
  }

  /**
   * 从指定目标获取可反射装饰器的元数据
   *
   * @template T - 可反射装饰器类型
   * @param decorator - 通过 Reflector.createDecorator 创建的装饰器
   * @param target - 装饰器所应用的目标（类或方法）
   * @returns 返回装饰器设置的元数据值，类型由装饰器泛型推断
   *
   * @example
   * ```typescript
   * const Roles = Reflector.createDecorator<string[]>();
   *
   * @Roles(['admin'])
   * class AdminController {}
   *
   * // 使用装饰器对象读取
   * const roles = reflector.get(Roles, AdminController);
   * // roles 类型为 string[], 值为 ['admin']
   * ```
   */
  public get<T extends ReflectableDecorator<any>>(
    decorator: T,
    target: Type<any> | Function,
  ): T extends ReflectableDecorator<any, infer R> ? R : unknown;

  /**
   * 从指定目标获取指定 key 的元数据
   *
   * @template TResult - 期望的返回类型
   * @template TKey - 元数据 key 的类型
   * @param metadataKey - 元数据的 key（字符串或 Symbol）
   * @param target - 装饰器所应用的目标（类或方法）
   * @returns 返回元数据值
   *
   * @example
   * ```typescript
   * // 使用 SetMetadata 设置的元数据
   * @SetMetadata('roles', ['admin'])
   * class AdminController {}
   *
   * // 使用字符串 key 读取
   * const roles = reflector.get<string[]>('roles', AdminController);
   * // roles 值为 ['admin']
   * ```
   */
  public get<TResult = any, TKey = any>(
    metadataKey: TKey,
    target: Type<any> | Function,
  ): TResult;

  /**
   * 从指定目标获取元数据的通用实现
   *
   * 此方法是 get 的实际实现，支持通过装饰器对象或 key 字符串读取元数据。
   *
   * @param metadataKeyOrDecorator - 元数据 key 或可反射装饰器
   * @param target - 目标类或方法
   * @returns 元数据值
   *
   * @example
   * ```typescript
   * // 方式一：使用装饰器对象
   * const Roles = Reflector.createDecorator<string[]>();
   * const roles = this.reflector.get(Roles, context.getHandler());
   *
   * // 方式二：使用字符串 key
   * const roles = this.reflector.get<string[]>('roles', context.getHandler());
   *
   * // 在守卫中的完整示例
   * @Injectable()
   * export class RolesGuard implements CanActivate {
   *   constructor(private reflector: Reflector) {}
   *
   *   canActivate(context: ExecutionContext): boolean {
   *     const roles = this.reflector.get(Roles, context.getHandler());
   *     if (!roles) return true;
   *
   *     const user = context.switchToHttp().getRequest().user;
   *     return roles.some(role => user.roles.includes(role));
   *   }
   * }
   * ```
   */
  public get<TResult = any, TKey = any>(
    metadataKeyOrDecorator: TKey,
    target: Type<any> | Function,
  ): TResult {
    // 如果传入的是装饰器对象，则使用其 KEY 属性；否则直接使用传入值作为 key
    const metadataKey =
      (metadataKeyOrDecorator as ReflectableDecorator<unknown>).KEY ??
      metadataKeyOrDecorator;

    // 使用 Reflect API 获取元数据
    return Reflect.getMetadata(metadataKey, target);
  }

  /**
   * 从多个目标批量获取装饰器元数据
   *
   * @template TParam - 装饰器参数类型
   * @template TTransformed - 转换后的类型
   * @param decorator - 可反射装饰器
   * @param targets - 目标数组（类和/或方法）
   * @returns 返回元数据值数组
   *
   * @example
   * ```typescript
   * const Roles = Reflector.createDecorator<string[]>();
   *
   * @Roles(['user'])
   * @Controller()
   * class UsersController {
   *   @Roles(['admin'])
   *   @Get()
   *   getUser() {}
   * }
   *
   * const allRoles = reflector.getAll(Roles, [handler, UsersController]);
   * // allRoles 值为 [['admin'], ['user']]
   * ```
   */
  public getAll<TParam = any, TTransformed = TParam>(
    decorator: ReflectableDecorator<TParam, TTransformed>,
    targets: (Type<any> | Function)[],
  ): TTransformed extends Array<any> ? TTransformed : TTransformed[];

  /**
   * 从多个目标批量获取指定 key 的元数据
   *
   * @template TResult - 期望的返回类型（数组）
   * @template TKey - 元数据 key 的类型
   * @param metadataKey - 元数据的 key
   * @param targets - 目标数组
   * @returns 返回元数据值数组
   */
  public getAll<TResult extends any[] = any[], TKey = any>(
    metadataKey: TKey,
    targets: (Type<any> | Function)[],
  ): TResult;

  /**
   * 批量获取元数据的通用实现
   *
   * 遍历所有目标，依次调用 get 方法获取各自的元数据值。
   *
   * @param metadataKeyOrDecorator - 元数据 key 或装饰器
   * @param targets - 目标数组
   * @returns 所有目标的元数据值数组
   *
   * @example
   * ```typescript
   * // 获取方法和类上的所有角色定义
   * const allRoles = reflector.getAll(Roles, [
   *   context.getHandler(),
   *   context.getClass(),
   * ]);
   * // 返回: [['admin'], ['user']] 或 [undefined, ['user']]
   * ```
   */
  public getAll<TResult extends any[] = any[], TKey = any>(
    metadataKeyOrDecorator: TKey,
    targets: (Type<any> | Function)[],
  ): TResult {
    // 对每个目标调用 get 方法，返回结果数组
    return (targets || []).map(target =>
      this.get(metadataKeyOrDecorator, target),
    ) as TResult;
  }

  /**
   * 从多个目标获取装饰器元数据并合并结果
   *
   * @template TParam - 装饰器参数类型
   * @template TTransformed - 转换后的类型
   * @param decorator - 可反射装饰器
   * @param targets - 目标数组
   * @returns 合并后的元数据值
   *
   * @example
   * ```typescript
   * const Roles = Reflector.createDecorator<string[]>();
   *
   * @Roles(['user'])
   * @Controller()
   * class UsersController {
   *   @Roles(['admin'])
   *   @Get()
   *   getUser() {}
   * }
   *
   * // 合并方法和类的角色
   * const roles = reflector.getAllAndMerge(Roles, [handler, UsersController]);
   * // roles 值为 ['admin', 'user']
   * ```
   */
  public getAllAndMerge<TParam = any, TTransformed = TParam>(
    decorator: ReflectableDecorator<TParam, TTransformed>,
    targets: (Type<any> | Function)[],
  ): TTransformed extends Array<any>
    ? TTransformed
    : TTransformed extends object
      ? TTransformed
      : TTransformed[];

  /**
   * 从多个目标获取指定 key 的元数据并合并结果
   *
   * @template TResult - 期望的返回类型（数组或对象）
   * @template TKey - 元数据 key 的类型
   * @param metadataKey - 元数据的 key
   * @param targets - 目标数组
   * @returns 合并后的元数据值
   */
  public getAllAndMerge<TResult extends any[] | object = any[], TKey = any>(
    metadataKey: TKey,
    targets: (Type<any> | Function)[],
  ): TResult;

  /**
   * 获取并合并元数据的通用实现
   *
   * 此方法会从所有目标获取元数据，然后根据值的类型进行智能合并：
   * - 数组会被 concat 连接
   * - 对象会被浅合并（后面的覆盖前面的同名属性）
   * - 其他类型会组成数组
   *
   * @param metadataKeyOrDecorator - 元数据 key 或装饰器
   * @param targets - 目标数组
   * @returns 合并后的结果
   *
   * @example
   * ```typescript
   * // 示例 1：合并数组类型的角色
   * const Roles = Reflector.createDecorator<string[]>();
   *
   * @Roles(['moderator', 'user'])
   * @Controller()
   * class PostsController {
   *   @Roles(['admin'])
   *   @Delete()
   *   deletePost() {}
   * }
   *
   * const roles = reflector.getAllAndMerge(Roles, [handler, PostsController]);
   * // 返回: ['admin', 'moderator', 'user']
   * ```
   *
   * @example
   * ```typescript
   * // 示例 2：合并对象类型的配置
   * interface CacheConfig {
   *   ttl?: number;
   *   key?: string;
   * }
   *
   * const Cache = Reflector.createDecorator<CacheConfig>();
   *
   * @Cache({ ttl: 60 })
   * @Controller()
   * class DataController {
   *   @Cache({ key: 'user-data' })
   *   @Get()
   *   getData() {}
   * }
   *
   * const config = reflector.getAllAndMerge(Cache, [handler, DataController]);
   * // 返回: { key: 'user-data', ttl: 60 }
   * ```
   */
  public getAllAndMerge<TResult extends any[] | object = any[], TKey = any>(
    metadataKeyOrDecorator: TKey,
    targets: (Type<any> | Function)[],
  ): TResult {
    // 获取所有目标的元数据，过滤掉 undefined
    const metadataCollection = this.getAll<any[], TKey>(
      metadataKeyOrDecorator,
      targets,
    ).filter(item => item !== undefined);

    // 如果没有任何元数据，返回空数组
    if (isEmpty(metadataCollection)) {
      return metadataCollection as TResult;
    }

    // 如果只有一个值
    if (metadataCollection.length === 1) {
      const value = metadataCollection[0];
      // 如果是对象，直接返回
      if (isObject(value)) {
        return value as TResult;
      }
      // 否则返回原数组
      return metadataCollection as TResult;
    }

    // 多个值时进行合并
    return metadataCollection.reduce((a, b) => {
      // 如果是数组，使用 concat 连接
      if (Array.isArray(a)) {
        return a.concat(b);
      }
      // 如果都是对象，使用展开运算符合并
      if (isObject(a) && isObject(b)) {
        return {
          ...a,
          ...b,
        };
      }
      // 其他情况，组成数组
      return [a, b];
    });
  }

  /**
   * 从多个目标获取装饰器元数据，返回第一个非 undefined 的值
   *
   * @template TParam - 装饰器参数类型
   * @template TTransformed - 转换后的类型
   * @param decorator - 可反射装饰器
   * @param targets - 目标数组（按优先级排序）
   * @returns 第一个有效的元数据值
   *
   * @example
   * ```typescript
   * const Roles = Reflector.createDecorator<string[]>();
   *
   * @Roles(['user'])  // 类级别默认
   * @Controller()
   * class UsersController {
   *   @Roles(['admin'])  // 方法级别覆盖
   *   @Get()
   *   adminOnly() {}
   *
   *   @Get()
   *   normalAccess() {}  // 没有方法级别设置
   * }
   *
   * // adminOnly 方法
   * const roles = reflector.getAllAndOverride(Roles, [adminHandler, UsersController]);
   * // 返回: ['admin'] - 方法级别优先
   *
   * // normalAccess 方法
   * const roles = reflector.getAllAndOverride(Roles, [normalHandler, UsersController]);
   * // 返回: ['user'] - 回退到类级别
   * ```
   */
  public getAllAndOverride<TParam = any, TTransformed = TParam>(
    decorator: ReflectableDecorator<TParam, TTransformed>,
    targets: (Type<any> | Function)[],
  ): TTransformed;

  /**
   * 从多个目标获取指定 key 的元数据，返回第一个非 undefined 的值
   *
   * @template TResult - 期望的返回类型
   * @template TKey - 元数据 key 的类型
   * @param metadataKey - 元数据的 key
   * @param targets - 目标数组（按优先级排序）
   * @returns 第一个有效的元数据值
   */
  public getAllAndOverride<TResult = any, TKey = any>(
    metadataKey: TKey,
    targets: (Type<any> | Function)[],
  ): TResult;

  /**
   * 获取并覆盖元数据的通用实现
   *
   * 按照 targets 数组的顺序遍历，返回第一个非 undefined 的值。
   * 这种模式非常适合实现"方法级配置优先于类级配置"的场景。
   *
   * @param metadataKeyOrDecorator - 元数据 key 或装饰器
   * @param targets - 目标数组，按优先级从高到低排序
   * @returns 第一个有效的元数据值，如果都没有则返回 undefined
   *
   * @example
   * ```typescript
   * // 典型用法：方法 -> 类 -> 模块 的优先级链
   * @Injectable()
   * export class AuthGuard implements CanActivate {
   *   constructor(private reflector: Reflector) {}
   *
   *   canActivate(context: ExecutionContext): boolean {
   *     // 优先使用方法级别的配置，其次是类级别
   *     const isPublic = this.reflector.getAllAndOverride(IS_PUBLIC_KEY, [
   *       context.getHandler(),  // 首先检查方法
   *       context.getClass(),    // 其次检查类
   *     ]);
   *
   *     if (isPublic) {
   *       return true;
   *     }
   *
   *     // 执行认证逻辑...
   *     return this.validateUser(context);
   *   }
   * }
   *
   * // 控制器使用示例
   * @Controller('auth')
   * @SetMetadata(IS_PUBLIC_KEY, false)  // 类级别：需要认证
   * export class AuthController {
   *   @Get('login')
   *   @SetMetadata(IS_PUBLIC_KEY, true)  // 方法级别：公开访问
   *   login() {}
   *
   *   @Get('profile')
   *   // 继承类级别配置：需要认证
   *   getProfile() {}
   * }
   * ```
   */
  public getAllAndOverride<TResult = any, TKey = any>(
    metadataKeyOrDecorator: TKey,
    targets: (Type<any> | Function)[],
  ): TResult | undefined {
    // 按顺序遍历目标，返回第一个非 undefined 的值
    for (const target of targets) {
      const result = this.get(metadataKeyOrDecorator, target);
      if (result !== undefined) {
        return result;
      }
    }
    // 所有目标都没有元数据，返回 undefined
    return undefined;
  }
}
