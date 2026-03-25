import { Type } from '../type.interface';
import { ClassTransformOptions } from './class-transform-options.interface';

/**
 * 类转换器包接口
 *
 * 定义 class-transformer 库需要实现的核心方法。
 * NestJS 内部使用此接口来与 class-transformer 库进行交互。
 *
 * @remarks
 * 此接口允许 NestJS 在运行时动态加载和使用 class-transformer 库，
 * 而不需要将其作为硬依赖。这使得 class-transformer 成为可选依赖。
 *
 * @example
 * ```typescript
 * import { plainToInstance, instanceToPlain } from 'class-transformer';
 *
 * // TransformerPackage 接口的实际实现
 * const transformer: TransformerPackage = {
 *   plainToInstance,
 *   classToPlain: instanceToPlain,  // 注意：新版本中改名为 instanceToPlain
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 在自定义序列化拦截器中使用
 * @Injectable()
 * export class SerializeInterceptor implements NestInterceptor {
 *   constructor(private transformer: TransformerPackage) {}
 *
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     return next.handle().pipe(
 *       map(data => {
 *         // 使用转换器将类实例转换为普通对象
 *         return this.transformer.classToPlain(data, {
 *           excludeExtraneousValues: true,
 *         });
 *       }),
 *     );
 *   }
 * }
 * ```
 *
 * @see ClassTransformOptions - 转换选项接口
 * @see {@link https://github.com/typestack/class-transformer | class-transformer 官方文档}
 */
export interface TransformerPackage {
  /**
   * 将普通对象转换为类实例
   *
   * 根据目标类的定义，将普通 JavaScript 对象转换为类实例。
   * 这个过程会应用类中定义的装饰器（如 @Type, @Expose, @Exclude 等）。
   *
   * @typeParam T - 目标类类型
   * @param cls - 目标类构造函数
   * @param plain - 要转换的普通对象或对象数组
   * @param options - 可选的转换选项
   * @returns 类实例或类实例数组
   *
   * @example
   * ```typescript
   * class User {
   *   @Expose()
   *   name: string;
   *
   *   @Type(() => Date)
   *   createdAt: Date;
   *
   *   @Exclude()
   *   password: string;
   * }
   *
   * const plain = {
   *   name: 'John',
   *   createdAt: '2024-01-01',
   *   password: 'secret',
   * };
   *
   * const user = transformer.plainToInstance(User, plain);
   * // user 是 User 类的实例
   * // user.createdAt 是 Date 对象
   * ```
   */
  plainToInstance<T>(
    cls: Type<T>,
    plain: unknown,
    options?: ClassTransformOptions,
  ): T | T[];

  /**
   * 将类实例转换为普通对象
   *
   * 将类实例转换为普通 JavaScript 对象。
   * 这个过程会应用类中定义的装饰器，可用于 API 响应序列化。
   *
   * @param object - 要转换的类实例或实例数组
   * @param options - 可选的转换选项
   * @returns 普通对象或普通对象数组
   *
   * @example
   * ```typescript
   * class User {
   *   @Expose()
   *   name: string;
   *
   *   @Exclude()
   *   password: string;
   *
   *   @Expose({ groups: ['admin'] })
   *   email: string;
   * }
   *
   * const user = new User();
   * user.name = 'John';
   * user.password = 'secret';
   * user.email = 'john@example.com';
   *
   * // 基本转换 - 排除 password
   * const plain = transformer.classToPlain(user);
   * // { name: 'John', email: 'john@example.com' }
   *
   * // 使用分组 - 只包含 admin 组的属性
   * const adminPlain = transformer.classToPlain(user, { groups: ['admin'] });
   * // { name: 'John', email: 'john@example.com' }
   * ```
   */
  classToPlain(
    object: unknown,
    options?: ClassTransformOptions,
  ): Record<string, any> | Record<string, any>[];
}
