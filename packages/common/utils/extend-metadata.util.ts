/**
 * 元数据扩展工具
 *
 * 该模块提供了扩展（而非覆盖）类元数据的功能。
 * 在 NestJS 中，许多装饰器需要累积元数据（如多个守卫、管道、拦截器），
 * 此工具函数确保新元数据被追加到现有元数据数组中。
 *
 * @module extend-metadata.util
 *
 * @description
 * 使用 Reflect Metadata API 来读取和定义元数据。
 * 这是装饰器实现的核心机制之一，允许在不丢失已有数据的情况下添加新数据。
 *
 * @example 在装饰器中使用（内部实现）
 * ```typescript
 * // UseGuards 装饰器的简化实现
 * function UseGuards(...guards: Type<CanActivate>[]) {
 *   return (target: Function) => {
 *     extendArrayMetadata(GUARDS_METADATA, guards, target);
 *   };
 * }
 *
 * // 多次使用 @UseGuards 会累积守卫
 * @UseGuards(AuthGuard)
 * @UseGuards(RolesGuard)
 * class ProtectedController {
 *   // 此控制器将应用 AuthGuard 和 RolesGuard
 * }
 * ```
 *
 * @example 累积效果演示
 * ```typescript
 * import { extendArrayMetadata } from '@nestjs/common/utils/extend-metadata.util';
 *
 * const FILTERS_KEY = 'filters';
 *
 * class TestController {}
 *
 * // 第一次添加
 * extendArrayMetadata(FILTERS_KEY, [Filter1], TestController);
 * // 元数据: [Filter1]
 *
 * // 第二次添加
 * extendArrayMetadata(FILTERS_KEY, [Filter2, Filter3], TestController);
 * // 元数据: [Filter1, Filter2, Filter3]
 *
 * // 获取累积的元数据
 * const filters = Reflect.getMetadata(FILTERS_KEY, TestController);
 * console.log(filters); // [Filter1, Filter2, Filter3]
 * ```
 */

/**
 * 扩展数组类型的元数据
 *
 * 该函数读取目标上的现有元数据（如果存在），将新元数据追加到数组末尾，
 * 然后重新定义元数据。这确保了多个装饰器可以累积而不是覆盖元数据。
 *
 * @template T - 元数据数组的元素类型
 *
 * @param key - 元数据键，用于标识要扩展的元数据
 * @param metadata - 要追加的新元数据数组
 * @param target - 目标函数/类，元数据将被定义在这个对象上
 *
 * @example 基本使用
 * ```typescript
 * const INTERCEPTORS_KEY = 'interceptors';
 *
 * // 初始状态：没有元数据
 * class MyController {}
 *
 * // 添加第一个拦截器
 * extendArrayMetadata(INTERCEPTORS_KEY, [LoggingInterceptor], MyController);
 *
 * // 添加更多拦截器
 * extendArrayMetadata(INTERCEPTORS_KEY, [CacheInterceptor, TimeoutInterceptor], MyController);
 *
 * // 结果
 * const interceptors = Reflect.getMetadata(INTERCEPTORS_KEY, MyController);
 * // interceptors = [LoggingInterceptor, CacheInterceptor, TimeoutInterceptor]
 * ```
 *
 * @example 在自定义装饰器中使用
 * ```typescript
 * import { extendArrayMetadata } from '@nestjs/common/utils/extend-metadata.util';
 *
 * const VALIDATORS_KEY = 'custom:validators';
 *
 * // 创建可累积的自定义装饰器
 * function UseValidators(...validators: Function[]): ClassDecorator {
 *   return (target: Function) => {
 *     extendArrayMetadata(VALIDATORS_KEY, validators, target);
 *   };
 * }
 *
 * // 使用装饰器
 * @UseValidators(EmailValidator)
 * @UseValidators(PhoneValidator, AddressValidator)
 * class UserDto {
 *   // 将累积所有三个验证器
 * }
 * ```
 *
 * @see {@link Reflect.getMetadata} - 用于读取元数据
 * @see {@link Reflect.defineMetadata} - 用于定义元数据
 */
export function extendArrayMetadata<T extends Array<unknown>>(
  key: string,
  metadata: T,
  target: Function,
) {
  // 获取现有元数据，如果不存在则使用空数组
  const previousValue = Reflect.getMetadata(key, target) || [];
  // 将新元数据追加到现有元数据后面
  const value = [...previousValue, ...metadata];
  // 重新定义元数据
  Reflect.defineMetadata(key, value, target);
}
