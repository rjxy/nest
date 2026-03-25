/**
 * 值合并工具
 *
 * 该模块提供了一个高阶函数，用于创建带有预定义属性值的类变体。
 * 这在 NestJS 内部用于创建带有特定配置的提供者或服务实例。
 *
 * @module merge-with-values.util
 *
 * @description
 * 工作原理:
 * 1. 接收一个数据对象
 * 2. 返回一个类装饰器函数
 * 3. 该装饰器创建原类的子类
 * 4. 子类的原型上会包含传入的数据属性
 * 5. 新类的名称会包含原类名和数据的 JSON 表示
 *
 * 这种模式常用于:
 * - 为管道、守卫等创建预配置的变体
 * - 工厂模式中创建带默认值的实例
 * - 依赖注入中区分同类型的不同配置
 *
 * @example 创建预配置的管道
 * ```typescript
 * import { MergeWithValues } from '@nestjs/common/utils/merge-with-values.util';
 * import { ValidationPipe } from '@nestjs/common';
 *
 * // 创建一个总是启用转换的 ValidationPipe 变体
 * @MergeWithValues({ transform: true, whitelist: true })
 * class TransformValidationPipe extends ValidationPipe {}
 *
 * // 使用
 * @Controller('users')
 * @UsePipes(TransformValidationPipe)
 * export class UsersController {}
 * ```
 *
 * @example 创建带配置的服务
 * ```typescript
 * import { MergeWithValues } from '@nestjs/common/utils/merge-with-values.util';
 *
 * class CacheService {
 *   ttl: number;
 *   prefix: string;
 *
 *   get(key: string) {
 *     return this.storage.get(`${this.prefix}:${key}`);
 *   }
 * }
 *
 * // 创建用户缓存服务变体
 * @MergeWithValues({ ttl: 3600, prefix: 'user' })
 * class UserCacheService extends CacheService {}
 *
 * // 创建会话缓存服务变体
 * @MergeWithValues({ ttl: 86400, prefix: 'session' })
 * class SessionCacheService extends CacheService {}
 * ```
 *
 * @example 查看生成的类名
 * ```typescript
 * @MergeWithValues({ timeout: 5000 })
 * class TimeoutInterceptor {}
 *
 * console.log(TimeoutInterceptor.name);
 * // 输出: 'TimeoutInterceptor{"timeout":5000}'
 * ```
 */

/**
 * 构造函数类型
 *
 * 表示一个可以通过 new 调用的类构造函数。
 *
 * @template T - 构造函数创建的实例类型
 */
export type Constructor<T> = new (...args: any[]) => T;

/* eslint-disable @typescript-eslint/no-empty-object-type */
/**
 * 创建带有预定义值的类装饰器
 *
 * 该函数返回一个类装饰器，它会创建目标类的子类，
 * 并将提供的数据对象的属性合并到子类的原型上。
 * 新类的名称会被修改以包含配置信息，便于调试和日志。
 *
 * @template T - 目标类的构造函数类型
 *
 * @param data - 要合并到类原型上的数据对象
 * @returns 类装饰器函数
 *
 * @example 基本使用
 * ```typescript
 * // 定义基类
 * class BaseInterceptor {
 *   timeout: number = 1000;
 *
 *   intercept(context, next) {
 *     // 使用 this.timeout
 *     return next.handle().pipe(
 *       timeout(this.timeout)
 *     );
 *   }
 * }
 *
 * // 使用 MergeWithValues 创建变体
 * const createTimeoutInterceptor = (ms: number) => {
 *   @MergeWithValues({ timeout: ms })
 *   class ConfiguredInterceptor extends BaseInterceptor {}
 *   return ConfiguredInterceptor;
 * };
 *
 * // 创建 5 秒超时的拦截器
 * const FiveSecondTimeout = createTimeoutInterceptor(5000);
 * ```
 *
 * @example 工厂模式
 * ```typescript
 * function createThrottleGuard(limit: number, ttl: number) {
 *   @MergeWithValues({ limit, ttl })
 *   class ConfiguredThrottleGuard extends ThrottleGuard {}
 *   return ConfiguredThrottleGuard;
 * }
 *
 * // 创建不同配置的限流守卫
 * const ApiThrottleGuard = createThrottleGuard(100, 60);
 * const AuthThrottleGuard = createThrottleGuard(5, 300);
 * ```
 *
 * @remarks
 * - 新类继承自原类，保留所有原有功能
 * - 数据对象的属性会直接合并到原型上
 * - 类名格式: `${原类名}${JSON.stringify(data)}`
 * - 这确保了不同配置的类有不同的标识符
 */
export const MergeWithValues = <T extends Constructor<{}>>(data: {
  [param: string]: any;
}) => {
  return (Metatype: T): any => {
    // 创建继承自原类的新类
    const Type = class extends Metatype {
      constructor(...args: any[]) {
        super(...args);
      }
    };

    // 生成唯一的类名，包含原类名和配置数据
    // 例如: "ValidationPipe{\"transform\":true}"
    const token = Metatype.name + JSON.stringify(data);

    // 修改类的 name 属性
    Object.defineProperty(Type, 'name', { value: token });

    // 将数据对象的属性合并到新类的原型上
    // 这样实例化时这些属性会自动可用
    Object.assign(Type.prototype, data);

    return Type;
  };
};
