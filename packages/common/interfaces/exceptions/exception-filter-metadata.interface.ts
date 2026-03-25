import { ExceptionFilter } from './exception-filter.interface';
import { Type } from '../type.interface';

/**
 * 异常过滤器元数据接口
 *
 * 定义异常过滤器的内部元数据结构。此接口主要由 NestJS 框架内部使用，
 * 用于存储和管理异常过滤器的相关信息。
 *
 * @remarks
 * 当你使用 `@Catch()` 装饰器定义异常过滤器时，框架会创建此元数据对象，
 * 包含过滤器的处理函数和它能捕获的异常类型列表。
 *
 * @example
 * ```typescript
 * // 框架内部使用示例
 * // 当你定义如下的异常过滤器时：
 * @Catch(HttpException, RpcException)
 * export class MultiExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException | RpcException, host: ArgumentsHost) {
 *     // 处理逻辑
 *   }
 * }
 *
 * // 框架内部会创建类似的元数据对象：
 * const metadata: ExceptionFilterMetadata = {
 *   func: MultiExceptionFilter.prototype.catch,
 *   exceptionMetatypes: [HttpException, RpcException],
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 自定义异常过滤器发现逻辑
 * import { EXCEPTION_FILTERS_METADATA } from '@nestjs/common/constants';
 *
 * function getExceptionFilters(target: any): ExceptionFilterMetadata[] {
 *   const filters = Reflect.getMetadata(EXCEPTION_FILTERS_METADATA, target);
 *   return filters?.map(filter => ({
 *     func: filter.catch.bind(filter),
 *     exceptionMetatypes: Reflect.getMetadata('catch', filter.constructor) || [],
 *   })) || [];
 * }
 * ```
 *
 * @see ExceptionFilter - 异常过滤器接口
 * @see Type - 类型接口
 * @internal 此接口主要供框架内部使用
 */
export interface ExceptionFilterMetadata {
  /**
   * 异常处理函数
   *
   * 引用异常过滤器的 `catch` 方法，用于实际处理捕获的异常。
   */
  func: ExceptionFilter['catch'];

  /**
   * 可捕获的异常类型列表
   *
   * 包含此异常过滤器能够捕获的所有异常类（构造函数）。
   * 当异常被抛出时，框架会检查异常是否是这些类型之一的实例。
   *
   * @example
   * ```typescript
   * // 对应 @Catch(HttpException, NotFoundException)
   * exceptionMetatypes: [HttpException, NotFoundException]
   * ```
   */
  exceptionMetatypes: Type<any>[];
}
